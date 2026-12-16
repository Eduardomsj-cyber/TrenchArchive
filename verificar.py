from pathlib import Path
import sys, json
from dotenv import dotenv_values
from playwright.sync_api import sync_playwright, expect

root=Path(__file__).parent
out=root/'evidencias';out.mkdir(exist_ok=True)
password=dotenv_values(root/'backend/.env')['DEMO_PASSWORD']
results=[]
def check(label,response,status):
    assert response.status==status, (label,response.status,response.text())
    results.append(f'{label}: HTTP {status}')
    return response.json()

with sync_playwright() as p:
    browser=p.chromium.launch(channel='msedge',headless=True)
    context=browser.new_context(viewport={'width':1440,'height':1000},device_scale_factor=1)
    page=context.new_page()
    base='http://127.0.0.1:5184'
    page.goto(base)
    expect(page.get_by_role('heading',name='Iniciar sesión')).to_be_visible()
    page.screenshot(path=str(out/'01-login.png'))
    req=context.request
    check('Acceso sin sesión',req.get(base+'/api/products'),401)
    check('Credencial inválida',req.post(base+'/api/login',data={'username':'prueba-local','password':'incorrecta'}),401)
    page.get_by_label('Contraseña').fill(password)
    page.get_by_role('button',name='Entrar al archivo').click()
    expect(page.get_by_role('heading',name='Catálogo')).to_be_visible()
    expect(page.locator('.product').first).to_be_visible()
    page.screenshot(path=str(out/'02-catalogo.png'),full_page=False)
    info=check('Sesión válida',req.get(base+'/api/session'),200)
    h={'X-CSRF-Token':info['csrf']}
    check('Petición sin CSRF',req.post(base+'/api/categories',data={'name':'prueba'}),403)
    f=check('Crear facción',req.post(base+'/api/factions',headers=h,data={'name':'Facción de prueba 82a2a1','description':'Validación CRUD'}),201)
    c=check('Crear categoría',req.post(base+'/api/categories',headers=h,data={'name':'Categoría de prueba 82a2a1'}),201)
    payload={'name':'Unidad de prueba 82a2a1','faction_id':f['id'],'category_id':c['id'],'price':100,'stock':5,'points':10,'description':'Prueba temporal'}
    prod=check('Crear miniatura',req.post(base+'/api/products',headers=h,data=payload),201)
    check('Consultar miniatura',req.get(base+'/api/products/'+str(prod['id'])),200)
    payload['name']='Unidad actualizada 82a2a1'
    check('Actualizar miniatura',req.put(base+'/api/products/'+str(prod['id']),headers=h,data=payload),200)
    check('Rechazar stock negativo',req.post(base+'/api/products',headers=h,data=dict(payload,stock=-1)),400)
    customer=check('Crear cliente',req.post(base+'/api/customers',headers=h,data={'name':'Cliente de prueba 82a2a1','email':'prueba-82a2a1@example.test'}),201)
    order=check('Crear pedido',req.post(base+'/api/orders',headers=h,data={'customer_id':customer['id'],'lines':[{'product_id':prod['id'],'quantity':2}]}),201)
    stock=check('Consultar stock reservado',req.get(base+'/api/products/'+str(prod['id'])),200)
    assert stock['stock']==3
    check('Rechazar pedido sin stock',req.post(base+'/api/orders',headers=h,data={'customer_id':customer['id'],'lines':[{'product_id':prod['id'],'quantity':99}]}),400)
    check('Cancelar pedido',req.put(base+'/api/orders/'+str(order['id']),headers=h,data={'status':'Cancelado'}),200)
    assert check('Stock restituido',req.get(base+'/api/products/'+str(prod['id'])),200)['stock']==5
    check('Bloquear cancelación duplicada',req.put(base+'/api/orders/'+str(order['id']),headers=h,data={'status':'Cancelado'}),409)
    body={'name':'Escuadrón de prueba 82a2a1','faction_id':f['id'],'budget':5,'lines':[{'product_id':prod['id'],'quantity':1}]}
    check('Rechazar exceso de puntos',req.post(base+'/api/squads',headers=h,data=body),400)
    body['budget']=50
    s=check('Crear escuadrón',req.post(base+'/api/squads',headers=h,data=body),201)
    check('Eliminar escuadrón',req.delete(base+'/api/squads/'+str(s['id']),headers=h),200)
    c2=check('Crear categoría temporal',req.post(base+'/api/categories',headers=h,data={'name':'Temporal 82a2a1'}),201)
    check('Eliminar categoría',req.delete(base+'/api/categories/'+str(c2['id']),headers=h),200)
    temp=check('Crear miniatura temporal',req.post(base+'/api/products',headers=h,data=dict(payload,name='Temporal '+str(prod['id']))),201)
    check('Eliminar miniatura',req.delete(base+'/api/products/'+str(temp['id']),headers=h),200)
    check('Proteger relaciones',req.delete(base+'/api/products/'+str(prod['id']),headers=h),409)
    (out/'pruebas.txt').write_text('\n'.join(results),encoding='utf-8')
    print('\n'.join(results),flush=True)
    # La evidencia muestra la interfaz y los datos obtenidos en esta ejecución.
    page.reload()
    expect(page.get_by_role('heading',name='Catálogo')).to_be_visible()
    page.get_by_role('button',name='Inventario').click()
    expect(page.get_by_role('button',name='+ Nuevo registro')).to_be_visible()
    page.screenshot(path=str(out/'03-inventario.png'))
    page.get_by_role('button',name='+ Nuevo registro').click()
    expect(page.get_by_role('dialog')).to_be_visible()
    page.screenshot(path=str(out/'04-modal.png'))
    page.get_by_role('dialog').get_by_role('button',name='×').click()
    page.get_by_role('button',name='Pedidos').click()
    expect(page.get_by_text('Pedido #'+str(order['id']))).to_be_visible()
    page.screenshot(path=str(out/'05-pedidos.png'))
    page.get_by_role('button',name='Escuadrones').click()
    page.get_by_label('Nombre',exact=True).fill('Vigilia nocturna')
    page.locator('.panel').first.locator('select').nth(0).select_option('1')
    page.locator('.panel').first.locator('select').nth(1).select_option('1')
    expect(page.get_by_text('35 / 200')).to_be_visible()
    page.screenshot(path=str(out/'06-escuadron.png'))
    page.get_by_role('button',name='Guardar escuadrón').click()
    expect(page.get_by_text('Escuadrón registrado.')).to_be_visible()
    page.get_by_role('button',name='Bitácora').click()
    expect(page.get_by_text('127.0.0.1').first).to_be_visible()
    page.screenshot(path=str(out/'07-bitacora.png'))
    page.goto(base+'/api/products')
    page.screenshot(path=str(out/'08-api.png'))
    browser.close()
(out/'pruebas.txt').write_text('\n'.join(results),encoding='utf-8')
print('\n'.join(results))
