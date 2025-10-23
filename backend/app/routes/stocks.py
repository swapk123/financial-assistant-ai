from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity
from bson import ObjectId
from datetime import datetime
import requests
import os
import yfinance as yf

stocks_bp = Blueprint('stocks', __name__)

# Alpha Vantage API (free tier)
ALPHA_VANTAGE_API_KEY = os.getenv('ALPHA_VANTAGE_API_KEY', 'demo')

# Helper function to get database instance
def get_db():
    return current_app.db

@stocks_bp.route('/portfolio', methods=['GET'])
@jwt_required()
def get_portfolio():
    try:
        user_id = get_jwt_identity()
        db = get_db()
        
        # Get user's stock portfolio
        portfolio = list(db.stocks.find({'user_id': ObjectId(user_id)}))
        
        # Fetch current prices and calculate values
        total_investment = 0
        total_current_value = 0
        updated_portfolio = []
        
        for stock in portfolio:
            # Get current price using yfinance
            try:
                ticker = yf.Ticker(stock['symbol'])
                current_price = ticker.history(period='1d')['Close'].iloc[-1]
                
                current_value = current_price * stock['quantity']
                investment = stock['purchase_price'] * stock['quantity']
                gain_loss = current_value - investment
                gain_loss_percentage = (gain_loss / investment) * 100
                
                updated_stock = {
                    '_id': str(stock['_id']),
                    'symbol': stock['symbol'],
                    'quantity': stock['quantity'],
                    'purchase_price': stock['purchase_price'],
                    'current_price': round(current_price, 2),
                    'current_value': round(current_value, 2),
                    'investment': round(investment, 2),
                    'gain_loss': round(gain_loss, 2),
                    'gain_loss_percentage': round(gain_loss_percentage, 2),
                    'company_name': ticker.info.get('longName', stock['symbol'])
                }
                
                updated_portfolio.append(updated_stock)
                total_investment += investment
                total_current_value += current_value
                
            except Exception as e:
                print(f"Error fetching data for {stock['symbol']}: {e}")
                continue
        
        total_gain_loss = total_current_value - total_investment
        total_gain_loss_percentage = (total_gain_loss / total_investment) * 100 if total_investment > 0 else 0
        
        summary = {
            'total_value': round(total_current_value, 2),
            'total_investment': round(total_investment, 2),
            'total_gain_loss': round(total_gain_loss, 2),
            'total_gain_loss_percentage': round(total_gain_loss_percentage, 2),
            'portfolio_count': len(updated_portfolio)
        }
        
        return jsonify({
            'portfolio': updated_portfolio,
            'summary': summary
        }), 200
        
    except Exception as e:
        print(f"Error fetching portfolio: {e}")
        return jsonify({'error': str(e)}), 500

@stocks_bp.route('/add', methods=['POST'])
@jwt_required()
def add_stock():
    try:
        user_id = get_jwt_identity()
        db = get_db()
        data = request.get_json()
        
        # Validate required fields
        required_fields = ['symbol', 'quantity', 'purchase_price']
        for field in required_fields:
            if field not in data:
                return jsonify({'error': f'Missing required field: {field}'}), 400
        
        # Validate stock symbol
        try:
            ticker = yf.Ticker(data['symbol'])
            info = ticker.info
            if not info.get('regularMarketPrice'):
                return jsonify({'error': 'Invalid stock symbol'}), 400
        except:
            return jsonify({'error': 'Invalid stock symbol'}), 400
        
        # Create stock entry
        stock = {
            'user_id': ObjectId(user_id),
            'symbol': data['symbol'].upper(),
            'quantity': int(data['quantity']),
            'purchase_price': float(data['purchase_price']),
            'purchase_date': datetime.utcnow(),
            'created_at': datetime.utcnow()
        }
        
        # Insert stock
        result = db.stocks.insert_one(stock)
        stock_id = str(result.inserted_id)
        
        return jsonify({
            'message': 'Stock added successfully',
            'stock_id': stock_id
        }), 201
        
    except Exception as e:
        print(f"Error adding stock: {e}")
        return jsonify({'error': str(e)}), 500

@stocks_bp.route('/<stock_id>', methods=['DELETE'])
@jwt_required()
def delete_stock(stock_id):
    try:
        user_id = get_jwt_identity()
        db = get_db()
        
        # Verify stock exists and belongs to user
        stock = db.stocks.find_one({
            '_id': ObjectId(stock_id),
            'user_id': ObjectId(user_id)
        })
        
        if not stock:
            return jsonify({'error': 'Stock not found'}), 404
        
        # Delete stock
        result = db.stocks.delete_one({'_id': ObjectId(stock_id)})
        
        if result.deleted_count == 1:
            return jsonify({'message': 'Stock deleted successfully'}), 200
        else:
            return jsonify({'error': 'Failed to delete stock'}), 500
            
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@stocks_bp.route('/search/<symbol>', methods=['GET'])
@jwt_required()
def search_stock(symbol):
    try:
        ticker = yf.Ticker(symbol)
        info = ticker.info
        
        if not info.get('regularMarketPrice'):
            return jsonify({'error': 'Stock not found'}), 404
        
        stock_data = {
            'symbol': symbol.upper(),
            'name': info.get('longName', 'N/A'),
            'current_price': info.get('regularMarketPrice', 0),
            'previous_close': info.get('regularMarketPreviousClose', 0),
            'change': info.get('regularMarketChange', 0),
            'change_percentage': info.get('regularMarketChangePercent', 0) * 100,
            'market_cap': info.get('marketCap', 'N/A'),
            'pe_ratio': info.get('trailingPE', 'N/A'),
            'sector': info.get('sector', 'N/A')
        }
        
        return jsonify(stock_data), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@stocks_bp.route('/market/trending', methods=['GET'])
@jwt_required()
def get_trending_stocks():
    try:
        # Popular stocks for trending section
        trending_symbols = ['AAPL', 'GOOGL', 'MSFT', 'TSLA', 'AMZN', 'META', 'NVDA', 'NFLX']
        trending_data = []
        
        for symbol in trending_symbols:
            try:
                ticker = yf.Ticker(symbol)
                info = ticker.info
                history = ticker.history(period='1d')
                
                if not history.empty:
                    stock_info = {
                        'symbol': symbol,
                        'name': info.get('shortName', symbol),
                        'current_price': info.get('regularMarketPrice', 0),
                        'change_percentage': info.get('regularMarketChangePercent', 0) * 100,
                        'volume': info.get('regularMarketVolume', 0)
                    }
                    trending_data.append(stock_info)
            except Exception as e:
                print(f"Error fetching {symbol}: {e}")
                continue
        
        return jsonify({'trending_stocks': trending_data}), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500