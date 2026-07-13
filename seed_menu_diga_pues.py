"""
Seeder del menú para el restaurante 'diga-pues'.
Crea categorías y productos evitando duplicados.
Ejecutar: python seed_menu_diga_pues.py
"""
from app.database import SessionLocal
from app.models import Restaurante, CategoriaMenu, Producto


CATEGORIAS = [
    {
        "nombre": "Hamburguesas Artesanales",
        "descripcion": "Carne artesanal de res, ingredientes frescos",
        "productos": [
            {
                "nombre": "Hamburguesa La Calidosa",
                "descripcion": "150g de carne artesanal de res, queso cheddar fundido, tocineta ahumada, ripio de papa, lechuga, tomate y salsa de la casa.",
                "precio": 22000,
            },
            {
                "nombre": "Hamburguesa Doble Todo",
                "descripcion": "Doble carne artesanal (300g en total), doble queso mozzarella, cebolla caramelizada, tocineta y salsa BBQ.",
                "precio": 29000,
            },
        ],
    },
    {
        "nombre": "Perros Calientes (Hot Dogs)",
        "descripcion": "Salchicha suiza premium, salsas artesanales",
        "productos": [
            {
                "nombre": "Perro Suizo Tradicional",
                "descripcion": "Salchicha suiza premium, queso costeño rallado, ripio de papa, cebolla picada y las tres salsas tradicionales.",
                "precio": 14000,
            },
            {
                "nombre": "Perro Especial Diga Pues",
                "descripcion": "Salchicha suiza mextiza, tocineta picada, doble queso fundido, piña calada artesanal y salsa de ajo de la casa.",
                "precio": 18000,
            },
        ],
    },
    {
        "nombre": "Maicitos y Salchipapas (Para Compartir)",
        "descripcion": "Para compartir en mesa o como acompañante",
        "productos": [
            {
                "nombre": "Maicitos con Pollo y Tocino",
                "descripcion": "Desgranado de maíz tierno salteado con mantequilla, pollo desmechado, tocineta crocante, bañado en queso fundido y ripio de papa.",
                "precio": 24000,
            },
            {
                "nombre": "Salchipapa Salvaje (Mediana)",
                "descripcion": "Cama de papa a la francesa con salchicha mextiza picada, chorizo premium, queso derretido, salsa de la casa y un toque de chimichurri.",
                "precio": 28000,
            },
        ],
    },
    {
        "nombre": "Bebidas",
        "descripcion": "Bebidas frías y preparadas",
        "productos": [
            {
                "nombre": "Gaseosa 350ml",
                "descripcion": "Botella de vidrio fría (Coca-Cola, Postobón o Cuatro según disponibilidad).",
                "precio": 4500,
            },
            {
                "nombre": "Limonada Cerezada",
                "descripcion": "Bebida refrescante granizada de limón natural con almíbar de cereza.",
                "precio": 8500,
            },
        ],
    },
]


def main():
    db = SessionLocal()

    try:
        restaurante = db.query(Restaurante).filter(Restaurante.slug == "diga-pues").first()
        if not restaurante:
            print(f"ERROR: No se encontró el restaurante con slug 'diga-pues'.")
            restaurantes = db.query(Restaurante).all()
            if restaurantes:
                print("Restaurantes disponibles:")
                for r in restaurantes:
                    print(f"  ID={r.id} slug='{r.slug}' nombre='{r.nombre_comercial}'")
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
