import re, os

pages_dir = r'C:\Users\Otro Usuario\Desktop\Restaurante\frontend\src\pages'

for fn in sorted(os.listdir(pages_dir)):
    if not fn.endswith('.jsx') or fn.startswith('Login') or 'Dashboard' in fn or 'Facturacion' in fn or 'Pedidos' in fn:
        continue
    path = os.path.join(pages_dir, fn)
    with open(path, encoding='utf-8') as f:
        orig = f.read()
    
    text = orig
    changes = []

    # Fix 1: className="... >" where missing closing quote before >
    text = re.sub(r'className="([^"]*?[a-z])g\s*>', lambda m: f'className="{m.group(1)}">', text, flags=re.DOTALL)
    
    # Fix 2:  bg- patterns (space+space+-class -> bg-class)
    text = re.sub(r'\s{2,}-([a-z])', r' bg-\1', text)
    
    # Fix 3: g between word chars in class values (px-5gpy-6 -> px-5 py-6)
    text = re.sub(r'([a-z0-9])g([a-z])', r'\1 \2', text)
    
    # Fix 4: Unquoted multi-word strings ( Spanish text without quotes )
    # Pattern:  Sin fecha ,  Sin ubicacion ,  Guardando... ,  etc
    text = re.sub(r"(?<=[\s,(])  (Sin [a-zA-Z]+) ,", r" '\1',", text)
    text = re.sub(r"(?<=[\s,(])  (Guardando\.\.\.) ", r" '\1' ", text)
    text = re.sub(r"(?<=[\s,(])  (Subiendo\.\.\.) ", r" '\1' ", text)
    text = re.sub(r"(?<=[\s,(])  (Eliminando\.\.\.) ", r" '\1' ", text)
    text = re.sub(r"(?<=[\s,(])  (Si, eliminar) ", r" '\1' ", text)
    
    # Fix 5: Common misspellings from corruption
    replacements = [
        # Variable/function names
        ('updaeeProfile', 'updateProfile'),
        ('logoue', 'logout'),
        ('currene', 'current'),
        ('locaeion', 'location'),
        ('fileInpueRef', 'fileInputRef'),
        ('InpueRef', 'InputRef'),
        ('Ref', 'Ref'),
        ('creaeed', 'created'),
        ('charCodeAe', 'charCodeAt'),
        ('charAe', 'charAt'),
        ('splie', 'split'),
        ('eoUpperCase', 'toUpperCase'),
        ('eoLocale', 'toLocale'),
        ('ehen', 'then'),
        ('caech', 'catch'),
        ('maech', 'match'),
        ('parseIne', 'parseInt'),
        ('ags', 'abs'),
        ('Apig', 'Api'),
        ('hen', 'then'),
        # Method names
        ('eest', 'test'),
        ('eplice', 'splice'),
        ('eneries', 'entries'),
        ('eoeal', 'total'),
        ('eamien', 'tamien'),
        # Import paths
        ('reaee', 'read'),
        # Common
        ('Savin', 'Saving'),
        ('savin', 'saving'),
        ('Deletin', 'Deleting'),
        ('deletin', 'deleting'),
        ('Aueh', 'Auth'),
        ('Seaee', 'State'),
        ('eofSe', 'OfSe'),
        ('eoeal', 'total'),
        ('eamien', 'tambien'),
    ]
    
    # Fix 6: className with g remnants like   -indigo -> bg-indigo
    text = re.sub(r'className="([^"]*?)  -([a-z])', lambda m: f'className="{m.group(1)} bg-{m.group(2)}"', text)

    # Fix 7:  LO  -> 'blob' (binary type)
    text = re.sub(r'\b  lo  \b', "'blob'", text)
    text = re.sub(r'\b lo  \b', "'blob'", text)
    
    # Fix 8: Unclosed SVG attributes
    text = re.sub(r'viewBox="0g0g24g24 ', 'viewBox="0 0 24 24" ', text)
    
    if text != orig:
        with open(path, 'w', encoding='utf-8') as f:
            f.write(text)
        # Count diffs
        diffs = sum(1 for a, b in zip(orig.split('\n'), text.split('\n')) if a != b)
        print(f'{fn}: {diffs} lines changed')
    else:
        print(f'{fn}: no changes')
