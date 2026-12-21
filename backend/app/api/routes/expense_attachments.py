from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db
from app.models.user import User
from app.models.expense import Expense
from app.models.expense_attachment import ExpenseAttachment
from app.schemas.expense_attachment import ExpenseAttachmentResponse
from app.services.expense_storage import (
    UPLOAD_DIR,
    save_expense_attachment,
)


router = APIRouter(
    prefix="/expenses",
    tags=["Expense Attachments"],
)


def get_safe_attachment_path(stored_path: str) -> Path:
    upload_root = UPLOAD_DIR.resolve()
    file_path = Path(stored_path).resolve()

    if not file_path.is_relative_to(upload_root):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Attachment not found",
        )

    return file_path


@router.post(
    "/{expense_id}/attachments",
    response_model=ExpenseAttachmentResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_expense_attachment(
    expense_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    expense = db.query(Expense).filter(
        Expense.id == expense_id,
        Expense.user_id == current_user.id,
    ).first()

    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")

    metadata = await save_expense_attachment(file)

    attachment = ExpenseAttachment(
        expense_id=expense.id,
        **metadata,
    )

    try:
        db.add(attachment)
        db.commit()
        db.refresh(attachment)
    except Exception:
        db.rollback()
        Path(metadata["file_path"]).unlink(missing_ok=True)
        raise

    return attachment


@router.get(
    "/{expense_id}/attachments",
    response_model=list[ExpenseAttachmentResponse],
)
def list_expense_attachments(
    expense_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    expense = db.query(Expense).filter(
        Expense.id == expense_id,
        Expense.user_id == current_user.id,
    ).first()

    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")

    return (
        db.query(ExpenseAttachment)
        .filter(ExpenseAttachment.expense_id == expense_id)
        .order_by(ExpenseAttachment.uploaded_at.desc())
        .all()
    )


@router.get(
    "/{expense_id}/attachments/{attachment_id}/download",
)
def download_expense_attachment(
    expense_id: int,
    attachment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    expense = db.query(Expense).filter(
        Expense.id == expense_id,
        Expense.user_id == current_user.id,
    ).first()

    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")

    attachment = db.query(ExpenseAttachment).filter(
        ExpenseAttachment.id == attachment_id,
        ExpenseAttachment.expense_id == expense_id,
    ).first()

    if not attachment:
        raise HTTPException(status_code=404, detail="Attachment not found")

    file_path = get_safe_attachment_path(attachment.file_path)

    if not file_path.is_file():
        raise HTTPException(status_code=404, detail="File not found on server")

    return FileResponse(
        path=file_path,
        media_type=attachment.content_type,
        filename=attachment.original_filename,
    )


@router.delete(
    "/{expense_id}/attachments/{attachment_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_expense_attachment(
    expense_id: int,
    attachment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    expense = db.query(Expense).filter(
        Expense.id == expense_id,
        Expense.user_id == current_user.id,
    ).first()

    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")

    attachment = db.query(ExpenseAttachment).filter(
        ExpenseAttachment.id == attachment_id,
        ExpenseAttachment.expense_id == expense_id,
    ).first()

    if not attachment:
        raise HTTPException(status_code=404, detail="Attachment not found")

    file_path = get_safe_attachment_path(attachment.file_path)

    db.delete(attachment)
    db.commit()

    file_path.unlink(missing_ok=True)