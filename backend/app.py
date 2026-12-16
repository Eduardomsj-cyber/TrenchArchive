import os
import secrets
from pathlib import Path
from datetime import timedelta
from decimal import Decimal, InvalidOperation
from flask import Flask, request, jsonify, session, send_from_directory
from dotenv import load_dotenv
from werkzeug.security import generate_password_hash, check_password_hash
from sqlalchemy import select, or_, text
from sqlalchemy.exc import IntegrityError
from models import *

load_dotenv(Path(__file__).with_name('.env'))
app = Flask(__name__, static_folder='../frontend/dist', static_url_path='')
app.config.update(SECRET_KEY=os.environ['SECRET_KEY'],
    SQLALCHEMY_DATABASE_URI=os.environ['DATABASE_URL'],
    SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE='Strict',
    SESSION_COOKIE_SECURE=False, PERMANENT_SESSION_LIFETIME=timedelta(minutes=30),
    MAX_CONTENT_LENGTH=32768)
db.init_app(app)

# Solo uso la IP de la conexión real. No confío en encabezados enviados por el cliente.
def log(event, success=True, username=None):
    db.session.add(Audit(username=(username or session.get('user','anónimo'))[:60],
                         ip=request.remote_addr or 'local', event=event, success=success))
    db.session.commit()

def fail(message, status=400):
    return jsonify(error=message), status

def data():
    value = request.get_json(silent=True)
    if not isinstance(value, dict):
        raise ValueError('Se requiere un objeto JSON.')
    return value

def string(d, key, size=100, required=True):
    value = d.get(key, '')
    if not isinstance(value, str) or len(value.strip()) > size or (required and not value.strip()):
        raise ValueError('Revisa el campo '+key+'.')
    return value.strip()

def integer(d, key, minimum=1, maximum=100000):
    value = d.get(key)
    if isinstance(value,bool) or not isinstance(value,int) or not minimum <= value <= maximum:
        raise ValueError('Valor inválido: '+key)
    return value

def get(model, id):
    item = db.session.get(model,id)
    if not item:
        raise ValueError('El registro seleccionado no existe.')
    return item

def serialize(item):
    result={}
    for c in item.__table__.columns:
        v=getattr(item,c.name)
        result[c.name]=float(v) if isinstance(v,Decimal) else v.isoformat() if hasattr(v,'isoformat') else v
    return result

@app.before_request
def protect():
    if not request.path.startswith('/api/'):
        return
    if request.path in ('/api/login','/api/status'):
        return
    if not session.get('user'):
        return fail('Inicia sesión.',401)
    if request.method not in ('GET','HEAD','OPTIONS'):
        if not secrets.compare_digest(request.headers.get('X-CSRF-Token',''),session.get('csrf','')):
            return fail('Solicitud no autorizada.',403)

@app.after_request
def headers(response):
    response.headers['X-Content-Type-Options']='nosniff'
    response.headers['X-Frame-Options']='DENY'
    response.headers['Referrer-Policy']='no-referrer'
    if request.path.startswith('/api/'):
        response.headers['Cache-Control']='no-store'
    return response

@app.errorhandler(ValueError)
def invalid(error):
    db.session.rollback()
    return fail(str(error))

@app.errorhandler(IntegrityError)
def conflict(error):
    db.session.rollback()
    return fail('El registro está duplicado o tiene relaciones activas.',409)

@app.get('/api/status')
def status():
    db.session.execute(text('SELECT 1'))
    return jsonify(status='Activo',database='PostgreSQL')

@app.post('/api/login')
def login():
    d=data()
    username=string(d,'username',60).lower()
    password=string(d,'password',200)
    # Limito los intentos fallidos recientes por usuario y por IP.
    cutoff=now()-timedelta(minutes=10)
    recent=Audit.query.filter(Audit.event=='login',Audit.success==False,
        Audit.created>=cutoff,or_(Audit.username==username,Audit.ip==request.remote_addr)).count()
    if recent>=5:
        return fail('Demasiados intentos. Intenta en 10 minutos.',429)
    user=User.query.filter_by(username=username).first()
    if not user or not check_password_hash(user.password,password):
        log('login',False,username)
        return fail('Credenciales incorrectas.',401)
    session.clear()
    session.permanent=True
    session['user']=user.username
    session['csrf']=secrets.token_urlsafe(32)
    log('login')
    return jsonify(user=user.username,csrf=session['csrf'])

@app.get('/api/session')
def current():
    return jsonify(user=session['user'],csrf=session['csrf'])

@app.post('/api/logout')
def logout():
    log('logout')
    session.clear()
    return jsonify(ok=True)

resources={'factions':Faction,'categories':Category,'products':Product,'customers':Customer}

def values(kind,d):
    v={'name':string(d,'name')}
    if kind=='factions':
        v['description']=string(d,'description',300,False)
    if kind=='customers':
        email=string(d,'email',150).lower()
        if '@' not in email or '.' not in email.split('@')[-1] or ' ' in email:
            raise ValueError('Correo inválido.')
        v['email']=email
    if kind=='products':
        for key,model in [('faction_id',Faction),('category_id',Category)]:
            v[key]=get(model,integer(d,key)).id
        try:
            price=Decimal(str(d.get('price')))
            if not price.is_finite() or price<0 or price>999999 or price!=price.quantize(Decimal('.01')):
                raise ValueError('Precio inválido.')
        except InvalidOperation:
            raise ValueError('Precio inválido.')
        v.update(price=price,stock=integer(d,'stock',0),points=integer(d,'points'),
                 description=string(d,'description',500,False))
    return v

# El mismo controlador maneja los catálogos. El servidor valida todos los datos.
@app.route('/api/<kind>',methods=['GET','POST'])
def collection(kind):
    model=resources.get(kind)
    if not model:
        return fail('Ruta inexistente.',404)
    if request.method=='GET':
        return jsonify([serialize(x) for x in model.query.order_by(model.id).all()])
    item=model(**values(kind,data()))
    db.session.add(item)
    db.session.flush()
    log('crear '+kind)
    return jsonify(serialize(item)),201

@app.route('/api/<kind>/<int:id>',methods=['GET','PUT','DELETE'])
def entity(kind,id):
    model=resources.get(kind)
    if not model:
        return fail('Ruta inexistente.',404)
    item=get(model,id)
    if request.method=='GET':
        return jsonify(serialize(item))
    if request.method=='DELETE':
        db.session.delete(item)
        log('eliminar '+kind)
        return jsonify(ok=True)
    for key,value in values(kind,data()).items():
        setattr(item,key,value)
    log('editar '+kind)
    return jsonify(serialize(item))

# Los pedidos reservan existencias dentro de una transacción de PostgreSQL.
@app.route('/api/orders',methods=['GET','POST'])
def orders():
    if request.method=='GET':
        return jsonify([dict(serialize(o),lines=[serialize(l) for l in o.lines],
            total=float(sum(l.price*l.quantity for l in o.lines))) for o in Order.query.order_by(Order.id.desc()).all()])
    d=data()
    customer=get(Customer,integer(d,'customer_id'))
    lines=d.get('lines')
    if not isinstance(lines,list) or not 1<=len(lines)<=50:
        raise ValueError('Agrega productos al pedido.')
    counts={}
    for l in lines:
        if not isinstance(l,dict): raise ValueError('Detalle inválido.')
        i=integer(l,'product_id'); counts[i]=counts.get(i,0)+integer(l,'quantity',1,100)
    order=Order(customer_id=customer.id)
    db.session.add(order)
    for i,qty in sorted(counts.items()):
        product=db.session.execute(select(Product).where(Product.id==i).with_for_update()).scalar_one_or_none()
        if not product or product.stock<qty:
            raise ValueError('Existencias insuficientes.')
        product.stock-=qty
        order.lines.append(OrderLine(product_id=i,quantity=qty,price=product.price))
    db.session.flush()
    log('crear pedido')
    return jsonify(id=order.id),201

@app.put('/api/orders/<int:id>')
def order_status(id):
    order=db.session.execute(select(Order).where(Order.id==id).with_for_update()).scalar_one_or_none()
    if not order: return fail('Pedido inexistente.',404)
    target=string(data(),'status',20)
    if order.status!='Registrado' or target not in ('Completado','Cancelado'):
        return fail('Transición no permitida.',409)
    if target=='Cancelado':
        for line in sorted(order.lines,key=lambda l:l.product_id):
            product=db.session.execute(select(Product).where(Product.id==line.product_id).with_for_update()).scalar_one()
            product.stock+=line.quantity
    order.status=target
    log('pedido '+target)
    return jsonify(ok=True)

# El constructor aplica puntos de demostración y verifica la facción elegida.
@app.route('/api/squads',methods=['GET','POST'])
def squads():
    if request.method=='GET':
        return jsonify([dict(serialize(s),lines=[serialize(l) for l in s.lines],
            total=sum(l.points*l.quantity for l in s.lines)) for s in Squad.query.all()])
    d=data()
    faction=get(Faction,integer(d,'faction_id'))
    squad=Squad(name=string(d,'name'),faction_id=faction.id,budget=integer(d,'budget',1,10000))
    lines=d.get('lines')
    if not isinstance(lines,list) or not 1<=len(lines)<=50:
        raise ValueError('Agrega miniaturas.')
    total=0
    for l in lines:
        if not isinstance(l,dict): raise ValueError('Detalle inválido.')
        product=get(Product,integer(l,'product_id'))
        qty=integer(l,'quantity',1,50)
        if product.faction_id!=faction.id:
            raise ValueError('La miniatura pertenece a otra facción.')
        total+=product.points*qty
        squad.lines.append(SquadLine(product_id=product.id,quantity=qty,points=product.points))
    if total>squad.budget:
        raise ValueError('El escuadrón supera el límite de puntos.')
    db.session.add(squad)
    log('crear escuadrón')
    return jsonify(id=squad.id,total=total),201

@app.delete('/api/squads/<int:id>')
def delete_squad(id):
    db.session.delete(get(Squad,id))
    log('eliminar escuadrón')
    return jsonify(ok=True)

@app.get('/api/audit')
def audit():
    return jsonify([serialize(a) for a in Audit.query.order_by(Audit.id.desc()).limit(100)])

def seed():
    db.create_all()
    if not User.query.first():
        db.session.add(User(username='admin',password=generate_password_hash(os.environ['DEMO_PASSWORD'])))
    if not Faction.query.first():
        factions=[Faction(name='Vigilia de Hierro',description='Infantería de asedio'),Faction(name='Ceniza Sagrada',description='Orden de exploradores'),Faction(name='Legión del Umbral',description='Guardianes de las ruinas')]
        categories=[Category(name='Infantería'),Category(name='Élite'),Category(name='Apoyo')]
        db.session.add_all(factions+categories)
        db.session.flush()
        for j,f in enumerate(factions):
            for i,(name,price,pts) in enumerate([('Centinela',390,35),('Caballero',690,65),('Portaestandarte',520,45)]):
                db.session.add(Product(name=name+' · '+f.name,faction_id=f.id,category_id=categories[i].id,price=price+j*40,stock=12+i,points=pts,description='Miniatura de colección, escala 32 mm.'))
        db.session.add(Customer(name='Cliente de muestra',email='demo@example.test'))
    db.session.commit()

if __name__=='__main__':
    with app.app_context():
        seed()
    app.run(host='127.0.0.1',port=5084,debug=False)
