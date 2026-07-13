"""
Seeder del menú para el restaurante 'la-kava'.
Crea categorías y productos evitando duplicados.
Ejecutar: python seed_menu_la_kava.py
"""
from app.database import SessionLocal
from app.models import Restaurante, CategoriaMenu, Producto


CATEGORIAS = [
    {
        "nombre": "Cafetería Especializada",
        "descripcion": "Cafés de origen y preparaciones artesanales",
        "productos": [
            {"nombre": "Cappuccino de la Casa", "descripcion": "Espresso con leche vaporizada y un toque sutil de canela local.", "precio": 6500},
            {"nombre": "Café Filtrado V60", "descripcion": "Café de origen especial de la región, preparado en método de filtrado manual.", "precio": 8000},
            {"nombre": "Nevado de Café", "descripcion": "Bebida fría granizada a base de café, crema batida y salsa de caramelo.", "precio": 11500},
        ],
    },
    {
        "nombre": "Coctelería y Licores",
        "descripcion": "Cócteles de autor y cerveza artesanal local",
        "productos": [
            {"nombre": "Gin Tonic Kava", "descripcion": "Ginebra premium, agua tónica, infusión de frutos rojos y una rodaja de limón.", "precio": 28000},
            {"nombre": "Mojito Clásico", "descripcion": "Ron blanco, buena hierbabuena, azúcar, limón y soda.", "precio": 22000},
            {"nombre": "Cerveza Artesanal Local", "descripcion": "Cerveza rubia tipo Ale, de producción local en el Eje Cafetero.", "precio": 10000},
        ],
    },
    {
        "nombre": "Para Compartir / Snacks",
        "descripcion": "Pasabocas y picadas para compartir en mesa",
        "productos": [
            {"nombre": "Picada Kava (Mediana)", "descripcion": "Dados de carne de cerdo, porción de papas criollas, arepitas con ahogao y chimichurri.", "precio": 35000},
            {"nombre": "Nachos Con Todo", "descripcion": "Totopos de maíz crocantes acompañados de guacamole rústico, frijol refrito y queso fundido.", "precio": 24000},
            {"nombre": "Canastitas de Plátano con Pollo", "descripcion": "Cuatro patacones en forma de canasta rellenos de pollo desmechado en salsa de la casa.", "precio": 18000},
        ],
    },
]


def main():
    db = SessionLocal()

    try:
        restaurante = db.query(Restaurante).filter(Restaurante.slug == "la-kava").first()
        if not restaurante:
            print("ERROR: No se encontró el restaurante con slug 'la-kava'.")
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
