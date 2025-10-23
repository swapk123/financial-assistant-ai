from datetime import datetime
import bcrypt

class User:
    def __init__(self, username, email, password):
        self.username = username
        self.email = email
        self.password_hash = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt())
        self.created_at = datetime.utcnow()
        self.balance = 0.0
    
    def check_password(self, password):
        return bcrypt.checkpw(password.encode('utf-8'), self.password_hash)
    
    def to_dict(self):
        return {
            'username': self.username,
            'email': self.email,
            'created_at': self.created_at,
            'balance': self.balance
        }