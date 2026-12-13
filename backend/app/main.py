from fastapi import FastAPI
from app.api.routes.auth import router as auth_router
from app.api.routes.customers import router as customers_router
from app.api.routes.invoices import router as invoices_router
from app.api.routes.expenses import router as expenses_router
from app.api.routes.expense_attachments import router as expense_attachments_router

app = FastAPI(
    title="Expense & Invoice Automation API",
    description="Backend API for expense and invoice management",
    version="1.0.0"
)


@app.get("/")
def home():
    return {
        "message": "Expense & Invoice Automation API is running!"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy"
    }


app.include_router(auth_router)
app.include_router(customers_router)
app.include_router(invoices_router)
app.include_router(expenses_router)
app.include_router(expense_attachments_router)