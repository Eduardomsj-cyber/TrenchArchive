from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import CheckConstraint
from datetime import datetime, timezone

db = SQLAlchemy()

def now():
    return datetime.now(timezone.utc)

# Las relaciones permiten consultar los datos sin repetir nombres en cada tabla.
class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(60), unique=True, nullable=False)
    password = db.Column(db.String(255), nullable=False)

class Faction(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), unique=True, nullable=False)
    description = db.Column(db.String(300), default='')

class Category(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), unique=True, nullable=False)

class Product(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    faction_id = db.Column(db.Integer, db.ForeignKey('faction.id'), nullable=False)
    category_id = db.Column(db.Integer, db.ForeignKey('category.id'), nullable=False)
    price = db.Column(db.Numeric(10,2), nullable=False)
    stock = db.Column(db.Integer, nullable=False)
    points = db.Column(db.Integer, nullable=False)
    description = db.Column(db.String(500), default='')
    __table_args__ = (CheckConstraint('price >= 0 AND stock >= 0 AND points > 0'),)

class Customer(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(150), unique=True, nullable=False)

class Order(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    customer_id = db.Column(db.Integer, db.ForeignKey('customer.id'), nullable=False)
    status = db.Column(db.String(20), default='Registrado')
    created = db.Column(db.DateTime(timezone=True), default=now)
    lines = db.relationship('OrderLine', cascade='all, delete-orphan')

class OrderLine(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer, db.ForeignKey('order.id'), nullable=False)
    product_id = db.Column(db.Integer, db.ForeignKey('product.id'), nullable=False)
    quantity = db.Column(db.Integer, nullable=False)
    price = db.Column(db.Numeric(10,2), nullable=False)
    __table_args__ = (CheckConstraint('quantity > 0'),)

class Squad(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    faction_id = db.Column(db.Integer, db.ForeignKey('faction.id'), nullable=False)
    budget = db.Column(db.Integer, nullable=False)
    lines = db.relationship('SquadLine', cascade='all, delete-orphan')

class SquadLine(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    squad_id = db.Column(db.Integer, db.ForeignKey('squad.id'), nullable=False)
    product_id = db.Column(db.Integer, db.ForeignKey('product.id'), nullable=False)
    quantity = db.Column(db.Integer, nullable=False)
    points = db.Column(db.Integer, nullable=False)

class Audit(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(60), nullable=False)
    ip = db.Column(db.String(64), nullable=False)
    event = db.Column(db.String(100), nullable=False)
    success = db.Column(db.Boolean, nullable=False)
    created = db.Column(db.DateTime(timezone=True), default=now)
