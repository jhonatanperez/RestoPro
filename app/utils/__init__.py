import re

from sqlalchemy.orm import Session

from app.models import Restaurante


def build_modulos_dict(restaurante: Restaurante) -> dict:
    return {
        "modulo_mesas": restaurante.modulo_mesas,
        "modulo_meseros_cocina": restaurante.modulo_meseros_cocina,
        "modulo_domicilios": restaurante.modulo_domicilios,
        "modulo_fidelizacion_crm": restaurante.modulo_fidelizacion_crm,
        "modulo_pedidos": restaurante.modulo_pedidos,
        "modulo_inventario": restaurante.modulo_inventario,
        "modulo_auditoria": restaurante.modulo_auditoria,
        "modulo_facturacion": restaurante.modulo_facturacion,
    }


def slugify(text: str) -> str:
    s = text.lower()
    s = re.sub(r"[^a-z0-9áéíóúñ\s-]", "", s)
    s = re.sub(r"[á]", "a", s)
    s = re.sub(r"[é]", "e", s)
    s = re.sub(r"[í]", "i", s)
    s = re.sub(r"[ó]", "o", s)
    s = re.sub(r"[ú]", "u", s)
    s = re.sub(r"[ñ]", "n", s)
    s = re.sub(r"[\s-]+", "-", s)
    s = s.strip("-")
    return s


def generate_unique_slug(db: Session, nombre: str) -> str:
    base = slugify(nombre)
    if not base:
        base = "restaurante"
    slug = base
    counter = 1
    while db.query(Restaurante).filter(Restaurante.slug == slug).first():
        slug = f"{base}-{counter}"
        counter += 1
    return slug
