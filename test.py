import traceback
try:
    import app.main
    print("Success")
except Exception as e:
    with open('error_utf8.log', 'w', encoding='utf-8') as f:
        traceback.print_exc(file=f)
