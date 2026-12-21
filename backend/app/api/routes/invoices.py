
from decimal import Decimal, ROUND_HALF_UP

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session, selectinload

from app.core.dependencies import get_db, get_current_user
from app.models.customer import Customer
from app.models.invoice import Invoice
from app.models.invoice_item import InvoiceItem
from app.models.settings import UserSettings
from app.models.user import User
from app.schemas.invoice import InvoiceCreate, InvoiceResponse
from app.schemas.invoice_status import InvoiceStatusUpdate
from app.services.invoice_pdf import generate_invoice_pdf

router = APIRouter(prefix="/invoices", tags=["Invoices"])

CENT = Decimal("0.01")


def money(value: Decimal) -> Decimal:
    return value.quantize(CENT, rounding=ROUND_HALF_UP)


@router.post(
    "/",
    response_model=InvoiceResponse,
    status_code=status.HTTP_201_CREATED
)
def create_invoice(
    invoice_data: InvoiceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    customer = db.query(Customer).filter(
        Customer.id == invoice_data.customer_id,
        Customer.user_id == current_user.id
    ).first()

    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer not found"
        )

    existing_invoice = db.query(Invoice).filter(
        Invoice.invoice_number == invoice_data.invoice_number,
        Invoice.user_id == current_user.id
    ).first()

    if existing_invoice:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Invoice number already exists"
        )

    if invoice_data.due_date < invoice_data.issue_date:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Due date cannot be before issue date"
        )

    subtotal = sum(
        (
            money(item.quantity * item.unit_price)
            for item in invoice_data.items
        ),
        Decimal("0.00")
    )

    vat_amount = money(
        subtotal * invoice_data.vat_rate / Decimal("100")
    )

    total_amount = money(subtotal + vat_amount)

    invoice = Invoice(
        user_id=current_user.id,
        customer_id=customer.id,
        invoice_number=invoice_data.invoice_number,
        issue_date=invoice_data.issue_date,
        due_date=invoice_data.due_date,
        currency=invoice_data.currency.upper(),
        subtotal=subtotal,
        vat_rate=invoice_data.vat_rate,
        vat_amount=vat_amount,
        total_amount=total_amount,
        status="draft"
    )

    for item_data in invoice_data.items:
        line_total = money(
            item_data.quantity * item_data.unit_price
        )

        invoice.items.append(
            InvoiceItem(
                description=item_data.description,
                quantity=item_data.quantity,
                unit_price=item_data.unit_price,
                line_total=line_total
            )
        )

    try:
        db.add(invoice)
        db.commit()
        db.refresh(invoice)

        return db.query(Invoice).options(
            selectinload(Invoice.items)
        ).filter(
            Invoice.id == invoice.id,
            Invoice.user_id == current_user.id
        ).first()

    except Exception:
        db.rollback()
        raise


@router.get("/", response_model=list[InvoiceResponse])
def list_invoices(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return db.query(Invoice).options(
        selectinload(Invoice.items)
    ).filter(
        Invoice.user_id == current_user.id
    ).order_by(
        Invoice.created_at.desc()
    ).all()


@router.get("/{invoice_id}", response_model=InvoiceResponse)
def get_invoice(
    invoice_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    invoice = db.query(Invoice).options(
        selectinload(Invoice.items)
    ).filter(
        Invoice.id == invoice_id,
        Invoice.user_id == current_user.id
    ).first()

    if not invoice:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invoice not found"
        )

    return invoice


@router.patch(
    "/{invoice_id}/status",
    response_model=InvoiceResponse
)
def update_invoice_status(
    invoice_id: int,
    status_data: InvoiceStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    invoice = db.query(Invoice).options(
        selectinload(Invoice.items)
    ).filter(
        Invoice.id == invoice_id,
        Invoice.user_id == current_user.id
    ).first()

    if not invoice:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invoice not found"
        )

    invoice.status = status_data.status

    db.commit()
    db.refresh(invoice)

    return invoice


@router.get("/{invoice_id}/pdf")
def download_invoice_pdf(
    invoice_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    invoice = db.query(Invoice).options(
        selectinload(Invoice.items)
    ).filter(
        Invoice.id == invoice_id,
        Invoice.user_id == current_user.id
    ).first()

    if not invoice:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invoice not found"
        )

    customer = db.query(Customer).filter(
        Customer.id == invoice.customer_id,
        Customer.user_id == current_user.id
    ).first()

    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer not found"
        )

    company_settings = db.query(UserSettings).filter(
        UserSettings.user_id == current_user.id
    ).first()

    pdf_buffer = generate_invoice_pdf(
        invoice,
        customer,
        company_settings
    )

    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={
            "Content-Disposition": (
                f'attachment; filename="{invoice.invoice_number}.pdf"'
            )
        }
    )
