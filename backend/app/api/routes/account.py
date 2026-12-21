
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_db, get_current_user
from app.core.security import hash_password, verify_password
from app.models.user import User
from app.schemas.account import (
    AccountProfileUpdate,
    AccountPasswordUpdate,
    AccountResponse,
)

router = APIRouter(
    prefix="/account",
    tags=["Account Settings"]
)


@router.get("/", response_model=AccountResponse)
def get_account(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    user = db.query(User).filter(
        User.id == current_user.id
    ).first()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Account not found"
        )

    return user


@router.put("/profile", response_model=AccountResponse)
def update_account_profile(
    profile_data: AccountProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    user = db.query(User).filter(
        User.id == current_user.id
    ).first()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Account not found"
        )

    existing_user = db.query(User).filter(
        User.email == profile_data.email,
        User.id != current_user.id
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered"
        )

    user.full_name = profile_data.full_name
    user.email = str(profile_data.email)

    try:
        db.commit()
        db.refresh(user)
        return user
    except Exception:
        db.rollback()
        raise


@router.patch("/password")
def change_account_password(
    password_data: AccountPasswordUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    user = db.query(User).filter(
        User.id == current_user.id
    ).first()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Account not found"
        )

    if not verify_password(
        password_data.current_password,
        user.hashed_password
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect"
        )

    if password_data.current_password == password_data.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different from current password"
        )

    user.hashed_password = hash_password(
        password_data.new_password
    )

    try:
        db.commit()
        return {
            "message": "Password changed successfully"
        }
    except Exception:
        db.rollback()
        raise
