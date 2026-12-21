
from pathlib import Path

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    UploadFile,
    status,
)
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.dependencies import get_db, get_current_user
from app.models.settings import UserSettings
from app.schemas.settings import SettingsUpdate, SettingsResponse
from app.services.company_logo_storage import (
    save_company_logo,
    UPLOAD_DIR,
)


router = APIRouter(
    prefix="/settings",
    tags=["Settings"]
)


def get_user_settings(db: Session, user_id: int) -> UserSettings:
    settings = db.query(UserSettings).filter(
        UserSettings.user_id == user_id
    ).first()

    if not settings:
        settings = UserSettings(user_id=user_id)
        db.add(settings)
        db.commit()
        db.refresh(settings)

    return settings


def get_safe_logo_path(logo_path: str) -> Path:
    upload_directory = UPLOAD_DIR.resolve()
    file_path = Path(logo_path).resolve()

    if not file_path.is_relative_to(upload_directory):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid logo file path."
        )

    if not file_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Company logo file not found."
        )

    return file_path


@router.get("/", response_model=SettingsResponse)
def get_settings(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return get_user_settings(db, current_user.id)


@router.put("/", response_model=SettingsResponse)
def update_settings(
    settings_data: SettingsUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    settings = get_user_settings(db, current_user.id)

    update_data = settings_data.model_dump(exclude_unset=True)

    if "website" in update_data and update_data["website"] is not None:
        update_data["website"] = str(update_data["website"])

    for field, value in update_data.items():
        setattr(settings, field, value)

    db.commit()
    db.refresh(settings)

    return settings


@router.post("/logo", response_model=SettingsResponse)
async def upload_company_logo(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    settings = get_user_settings(db, current_user.id)

    old_logo_path = settings.logo_path
    uploaded_logo = await save_company_logo(file)
    new_logo_path = uploaded_logo["file_path"]

    settings.logo_path = new_logo_path

    try:
        db.commit()
        db.refresh(settings)
    except Exception:
        db.rollback()

        new_file = Path(new_logo_path)
        if new_file.exists():
            new_file.unlink()

        raise

    # Remove the previous logo only after the new one is saved.
    if old_logo_path and old_logo_path != new_logo_path:
        try:
            old_file = get_safe_logo_path(old_logo_path)
            old_file.unlink(missing_ok=True)
        except (HTTPException, OSError):
            pass

    return settings


@router.get("/logo")
def preview_company_logo(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    settings = get_user_settings(db, current_user.id)

    if not settings.logo_path:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No company logo uploaded."
        )

    file_path = get_safe_logo_path(settings.logo_path)

    extension_to_type = {
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".webp": "image/webp",
    }

    media_type = extension_to_type.get(file_path.suffix.lower())

    if not media_type:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported logo format."
        )

    return FileResponse(
        path=file_path,
        media_type=media_type
    )


@router.delete("/logo", response_model=SettingsResponse)
def delete_company_logo(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    settings = get_user_settings(db, current_user.id)

    old_logo_path = settings.logo_path

    if not old_logo_path:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No company logo to delete."
        )

    settings.logo_path = None

    db.commit()
    db.refresh(settings)

    try:
        old_file = get_safe_logo_path(old_logo_path)
        old_file.unlink(missing_ok=True)
    except (HTTPException, OSError):
        pass

    return settings
