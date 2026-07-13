from fastapi import HTTPException, status
from sqlalchemy.orm import Session


def get_or_404(db: Session, model, id: int, detail: str | None = None) -> object:
    obj = db.query(model).filter(model.id == id).first()
    if not obj:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=detail or f"{model.__name__} no encontrado",
        )
    return obj
