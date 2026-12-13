
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ExpenseAttachmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    expense_id: int
    original_filename: str
    content_type: str
    file_size: int
    uploaded_at: datetime
