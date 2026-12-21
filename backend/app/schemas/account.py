
from datetime import datetime

from pydantic import BaseModel, EmailStr, Field, ConfigDict


class AccountProfileUpdate(BaseModel):
    full_name: str = Field(
        min_length=2,
        max_length=150
    )
    email: EmailStr


class AccountPasswordUpdate(BaseModel):
    current_password: str = Field(
        min_length=8,
        max_length=128
    )
    new_password: str = Field(
        min_length=8,
        max_length=128
    )


class AccountResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: EmailStr
    is_active: bool
    created_at: datetime
