"""
Seeder del menú para el restaurante 'restaurante-chino'.
Crea categorías y productos evitando duplicados.
Ejecutar: python seed_menu_restaurante_chino.py
"""
from app.database import SessionLocal
from app.models import Restaurante, CategoriaMenu, Producto


CATEGORIAS = [
    {
        "nombre": "Arroces y Fideos (Wok)",
        "descripcion": "Salteados al wok preparados al instante",
        "productos": [
            {
                "nombre": "Arroz Especial Chino (Familiar)",
                "descripcion": "Arroz salteado al wok con raíces chinas, cebollín, trozos de pollo, lomo de cerdo y camarones tiernos.",
                "precio": 38000,
            },
            {
                "nombre": "Lo Mein de Pollo (Tallarines)",
                "descripcion": "Fideos de huevo salteados al wok con verduras crujientes (zanahoria, pimentón, brócoli) y tiras de pollo sazonadas.",
                "precio": 24000,
            },
            {
                "nombre": "Arroz Chaufa de Cerdo",
                "descripcion": "Arroz salteado al estilo oriental con tortilla de huevo, cebollín, jengibre y trozos de cerdo ahumado.",
                "precio": 22000,
            },
        ],
    },
    {
        "nombre": "Platos Fuertes y Especialidades",
        "descripcion": "Platos principales de la cocina oriental",
        "productos": [
            {
                "nombre": "Pollo Agridulce Oriental",
                "descripcion": "Trozos de pechuga de pollo apanados y crujientes, salteados con piña, pimentón, cebolla y nuestra salsa agridulce especial.",
                "precio": 26000,
            },
            {
                "nombre": "Lomo de Res en Salsa de Ostras",
                "descripcion": "Finas lonjas de lomo de res salteadas con brócoli fresco, champiñones y una salsa oscura de ostras premium.",
                "precio": 29000,
            },
            {
                "nombre": "Cerdo Kung Pao (Picante)",
                "descripcion": "Trozos de cerdo salteados con pimentón, cebolla, maní tostado y ají seco en una salsa picante y dulce.",
                "precio": 25000,
            },
        ],
    },
    {
        "nombre": "Entradas y Acompañamientos",
        "descripcion": "Para compartir o empezar la experiencia",
        "productos": [
            {
                "nombre": "Rollos de Primavera (x3)",
                "descripcion": "Rollitos crujientes de masa delgada rellenos de vegetales salteados y carne, acompañados de salsa agridulce.",
                "precio": 9000,
            },
            {
                "nombre": "Mariposas Chinas Fritas (x6)",
                "descripcion": "Wantán crocante relleno de carne molida sazonada, ideal para picar antes del plato fuerte.",
                "precio": 11000,
            },
            {
                "nombre": "Porción de Panes Chinos (x2)",
                "descripcion": "Pancitos tradicionales cocidos al vapor y luego fritos, dorados por fuera y suaves por dentro.",
                "precio": 6000,
            },
        ],
    },
]


def main():
    db = SessionLocal()

    try:
        restaurante = db.query(Restaurante).filter(Restaurante.slug == "restaurante-chino").first()
        if not restaurante:
            print("ERROR: No se encontró el restaurante con slug 'restaurante-chino'.")
            return

        restaurante_id = restaurante.id
        print(f"Restaurante encontrado: {restaurante.nombre_comercial} (ID={restaurante_id})")

        total_productos = 0

        for cat_data in CATEGORIAS:
            categoria = db.query(CategoriaMenu).filter(
                CategoriaMenu.restaurante_id == restaurante_id,
                CategoriaMenu.nombre == cat_data["nombre"],
            ).first()

            if not categoria:
                categoria = CategoriaMenu(
                    restaurante_id=restaurante_id,
                    nombre=cat_data["nombre"],
                    descripcion=cat_data.get("descripcion"),
                )
                db.add(categoria)
                db.flush()
                print(f"  Categoría creada: {cat_data['nombre']}")
            else:
                print(f"  Categoría ya existe: {cat_data['nombre']}")

            for prod_data in cat_data["productos"]:
                existente = db.query(Producto).filter(
                    Producto.restaurante_id == restaurante_id,
                    Producto.nombre == prod_data["nombre"],
                ).first()

                if existente:
                    print(f"    Producto ya existe: {prod_data['nombre']}")
                    continue

                producto = Producto(
                    restaurante_id=restaurante_id,
                    categoria_id=categoria.id,
                    nombre=prod_data["nombre"],
                    descripcion=prod_data.get("descripcion"),
                    precio=prod_data["precio"],
                    disponible=True,
                )
                db.add(producto)
                total_productos += 1
                print(f"    Producto insertado: {prod_data['nombre']} (${prod_data['precio']:,})")

        db.commit()
        print(f"\nSeeder completado. {total_productos} productos insertados para '{restaurante.nombre_comercial}'.")

    except Exception as e:
        db.rollback()
        print(f"ERROR durante la inserción: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
