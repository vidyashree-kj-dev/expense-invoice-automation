
from io import BytesIO
from pathlib import Path
from xml.sax.saxutils import escape

from PIL import Image as PILImage

from reportlab.lib import colors
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    Image,
)


def safe_text(value):
    """Escape text before inserting it into a ReportLab Paragraph."""
    return escape(str(value)) if value is not None else ""


def get_company_logo(logo_path):
    """Load an uploaded PNG, JPG or WebP logo safely."""
    if not logo_path:
        return None

    try:
        upload_directory = Path("uploads/company_logos").resolve()
        file_path = Path(logo_path).resolve()

        if not file_path.is_relative_to(upload_directory):
            return None

        if not file_path.is_file():
            return None

        # Convert supported image formats, including WebP, into PNG.
        image_buffer = BytesIO()

        with PILImage.open(file_path) as logo:
            logo.thumbnail((500, 500))
            if logo.mode not in ("RGB", "RGBA"):
                logo = logo.convert("RGBA")

            logo.save(image_buffer, format="PNG")

        image_buffer.seek(0)

        return Image(
            image_buffer,
            width=35 * mm,
            height=25 * mm,
            kind="proportional",
        )

    except Exception:
        return None


def generate_invoice_pdf(invoice, customer, company_settings=None):
    buffer = BytesIO()

    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=20 * mm,
        leftMargin=20 * mm,
        topMargin=15 * mm,
        bottomMargin=20 * mm,
    )

    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        "InvoiceTitle",
        parent=styles["Title"],
        alignment=TA_RIGHT,
        fontSize=24,
        textColor=colors.HexColor("#243B53"),
        spaceAfter=10,
    )

    company_style = ParagraphStyle(
        "CompanyName",
        parent=styles["Heading2"],
        fontSize=14,
        textColor=colors.HexColor("#243B53"),
        spaceAfter=5,
    )

    right_style = ParagraphStyle(
        "RightAligned",
        parent=styles["Normal"],
        alignment=TA_RIGHT,
    )

    small_style = ParagraphStyle(
        "CompanyDetails",
        parent=styles["Normal"],
        fontSize=8,
        leading=11,
    )

    story = []

    # Company branding
    company_content = []

    if company_settings:
        logo = get_company_logo(company_settings.logo_path)

        if logo:
            company_content.append(logo)
            company_content.append(Spacer(1, 5))

        if company_settings.company_name:
            company_content.append(
                Paragraph(
                    safe_text(company_settings.company_name),
                    company_style,
                )
            )

        company_details = [
            company_settings.business_email,
            company_settings.phone,
            company_settings.website,
            company_settings.billing_address,
            (
                f"Tax ID: {company_settings.tax_id}"
                if company_settings.tax_id
                else None
            ),
        ]

        for detail in company_details:
            if detail:
                formatted_detail = safe_text(detail).replace(
                    "\n", "<br/>"
                )
                company_content.append(
                    Paragraph(formatted_detail, small_style)
                )

    if not company_content:
        company_content.append(
            Paragraph("<b>Company Information</b>", styles["Normal"])
        )

    # Invoice information
    invoice_details = [
        ["Invoice Number:", safe_text(invoice.invoice_number)],
        ["Issue Date:", str(invoice.issue_date)],
        ["Due Date:", str(invoice.due_date)],
        ["Status:", safe_text(invoice.status.upper())],
    ]

    details_table = Table(
        invoice_details,
        colWidths=[32 * mm, 48 * mm],
    )

    details_table.setStyle(
        TableStyle([
            ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("ALIGN", (0, 0), (-1, -1), "RIGHT"),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ])
    )

    invoice_content = [
        Paragraph("INVOICE", title_style),
        details_table,
    ]

    header_table = Table(
        [[company_content, invoice_content]],
        colWidths=[85 * mm, 85 * mm],
    )

    header_table.setStyle(
        TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 0),
            ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
        ])
    )

    story.append(header_table)
    story.append(Spacer(1, 15))

    # Customer information
    story.append(
        Paragraph("<b>Bill To</b>", styles["Heading2"])
    )

    story.append(
        Paragraph(safe_text(customer.company_name), styles["Normal"])
    )

    if customer.contact_person:
        story.append(
            Paragraph(safe_text(customer.contact_person), styles["Normal"])
        )

    if customer.email:
        story.append(
            Paragraph(safe_text(customer.email), styles["Normal"])
        )

    if customer.phone:
        story.append(
            Paragraph(safe_text(customer.phone), styles["Normal"])
        )

    if customer.billing_address:
        address = safe_text(customer.billing_address).replace(
            "\n", "<br/>"
        )
        story.append(
            Paragraph(address, styles["Normal"])
        )

    if customer.tax_id:
        story.append(
            Paragraph(
                f"Tax ID: {safe_text(customer.tax_id)}",
                styles["Normal"],
            )
        )

    story.append(Spacer(1, 20))

    # Invoice items
    item_data = [
        ["Description", "Quantity", "Unit Price", "Total"]
    ]

    for item in invoice.items:
        item_data.append([
            Paragraph(safe_text(item.description), styles["Normal"]),
            str(item.quantity),
            f"{invoice.currency} {item.unit_price:.2f}",
            f"{invoice.currency} {item.line_total:.2f}",
        ])

    items_table = Table(
        item_data,
        colWidths=[75 * mm, 25 * mm, 35 * mm, 35 * mm],
        repeatRows=1,
    )

    items_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#243B53")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
            ("ALIGN", (1, 1), (-1, -1), "RIGHT"),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 8),
        ])
    )

    story.append(items_table)
    story.append(Spacer(1, 20))

    # Invoice totals
    totals_data = [
        ["Subtotal", f"{invoice.currency} {invoice.subtotal:.2f}"],
        [
            f"VAT ({invoice.vat_rate}%)",
            f"{invoice.currency} {invoice.vat_amount:.2f}",
        ],
        ["Total", f"{invoice.currency} {invoice.total_amount:.2f}"],
    ]

    totals_table = Table(
        totals_data,
        colWidths=[120 * mm, 50 * mm],
        hAlign="RIGHT",
    )

    totals_table.setStyle(
        TableStyle([
            ("ALIGN", (1, 0), (1, -1), "RIGHT"),
            ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
            ("LINEABOVE", (0, -1), (-1, -1), 1, colors.black),
            ("TOPPADDING", (0, 0), (-1, -1), 8),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ])
    )

    story.append(totals_table)

    document.build(story)

    buffer.seek(0)
    return buffer
