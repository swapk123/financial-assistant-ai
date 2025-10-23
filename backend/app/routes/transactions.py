from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity
from bson import ObjectId
from datetime import datetime, timedelta
import json
import pdfplumber
import io
import re
import os

# ✅ BLUEPRINT MUST BE AT TOP LEVEL
transactions_bp = Blueprint('transactions', __name__)

# Helper function to get database instance
def get_db():
    return current_app.db

# ✅ Define helper functions FIRST
def parse_date_enhanced(date_str):
    """Enhanced date parsing for Indian formats"""
    try:
        date_str = date_str.strip()
        
        # Remove any extra text in date
        date_str = re.sub(r'[^\d/\-\.]', '', date_str)
        
        for sep in ['/', '-', '.']:
            if sep in date_str:
                parts = date_str.split(sep)
                if len(parts) == 3:
                    # Handle YY format
                    if len(parts[2]) == 2:
                        parts[2] = '20' + parts[2]
                    
                    # Try DD/MM/YYYY (Indian format)
                    try:
                        day, month, year = int(parts[0]), int(parts[1]), int(parts[2])
                        if 1 <= day <= 31 and 1 <= month <= 12 and year >= 2000:
                            return datetime(year, month, day)
                    except ValueError:
                        pass
                    
                    # Try MM/DD/YYYY (US format)
                    try:
                        month, day, year = int(parts[0]), int(parts[1]), int(parts[2])
                        if 1 <= day <= 31 and 1 <= month <= 12 and year >= 2000:
                            return datetime(year, month, day)
                    except ValueError:
                        pass
        
        return None
    except Exception as e:
        print(f"⚠️ Error parsing date {date_str}: {e}")
        return None

def parse_amount_enhanced(amount_str):
    """Enhanced amount parsing for Indian formats"""
    try:
        # Remove spaces, commas, and currency symbols
        cleaned = re.sub(r'[₹$,€£¥\s]', '', amount_str.strip())
        
        # Handle negative amounts with various indicators
        is_negative = False
        if cleaned.startswith('-'):
            is_negative = True
            cleaned = cleaned[1:]
        elif cleaned.startswith('+'):
            cleaned = cleaned[1:]
        elif 'DR' in amount_str.upper():
            is_negative = True
        elif 'CR' in amount_str.upper():
            is_negative = False
        
        # Handle Indian numbering system (commas as thousand separators)
        cleaned = cleaned.replace(',', '')
        
        amount = float(cleaned)
        return -amount if is_negative else amount
        
    except ValueError as e:
        print(f"⚠️ Error parsing amount {amount_str}: {e}")
        return None

def clean_description_enhanced(desc):
    """Enhanced description cleaning for Indian transactions"""
    # Remove extra spaces
    cleaned = re.sub(r'\s+', ' ', desc.strip())
    
    # Remove common transaction type prefixes
    prefixes = ['UPI', 'IMPS', 'NEFT', 'RTGS', 'DR', 'CR', 'W/D', 'DEP', 'WD', 'ATM', 'POS']
    for prefix in prefixes:
        cleaned = re.sub(r'^' + prefix + r'\s*', '', cleaned, flags=re.IGNORECASE)
    
    # Remove reference numbers and codes
    cleaned = re.sub(r'[A-Z]{3,}\d+', '', cleaned)  # Remove codes like REF123, TXN456
    cleaned = re.sub(r'\b\d{10,}\b', '', cleaned)   # Remove long numbers (account/ref numbers)
    
    return cleaned.strip()

def categorize_transaction_enhanced(description):
    """Enhanced categorization for Indian spending patterns"""
    desc_lower = description.lower()
    
    # Enhanced category mapping for Indian context
    category_keywords = {
        'Groceries': [
            'big basket', 'bigbasket', 'grocery', 'supermarket', 'vegetable', 'fruit', 'kirana',
            'more', 'dmart', 'reliance fresh', 'spar', 'food', 'mart'
        ],
        'Food & Dining': [
            'zomato', 'swiggy', 'restaurant', 'cafe', 'food court', 'dining', 'eat', 'pizza',
            'burger', 'coffee', 'mcdonald', 'kfc', 'domino', 'subway', 'starbucks', 'barista'
        ],
        'Shopping': [
            'amazon', 'flipkart', 'myntra', 'ajio', 'nykaa', 'shopping', 'mall', 'store',
            'fashion', 'clothes', 'lifestyle', 'max fashion', 'pantaloons', 'central'
        ],
        'Transportation': [
            'uber', 'ola', 'rapido', 'auto', 'taxi', 'fuel', 'petrol', 'diesel', 'bus',
            'train', 'metro', 'irctc', 'railway', 'transport'
        ],
        'Entertainment': [
            'netflix', 'prime', 'hotstar', 'movie', 'cinema', 'theater', 'pvr', 'inox',
            'entertainment', 'game', 'spotify', 'youtube premium'
        ],
        'Utilities': [
            'electricity', 'water', 'gas', 'bill', 'mobile', 'internet', 'wifi', 'broadband',
            'jio', 'airtel', 'vi', 'bsnl', 'recharge', 'postpaid'
        ],
        'Investments': [
            'mutual fund', 'stock', 'share', 'sip', 'equity', 'investment', 'zerodha',
            'groww', 'upstox', 'angel broking', 'icici direct'
        ],
        'Insurance': [
            'insurance', 'premium', 'policy', 'lic', 'hdfc life', 'icici prudential'
        ],
        'Healthcare': [
            'medical', 'hospital', 'doctor', 'pharmacy', 'medicine', 'clinic', 'apollo',
            'max healthcare', 'fortis', 'medicines'
        ],
        'EMI & Loans': [
            'emi', 'loan', 'repayment', 'hdfc bank', 'icici bank', 'sbi card', 'axis bank'
        ],
        'Transfer': [
            'transfer', 'sent', 'received', 'imps', 'neft', 'rtgs', 'upi', 'to', 'from'
        ],
        'Salary': [
            'salary', 'payroll', 'income', 'deposit', 'credited'
        ],
        'Rent': [
            'rent', 'house rent', 'room rent', 'lease'
        ]
    }
    
    for category, keywords in category_keywords.items():
        if any(keyword in desc_lower for keyword in keywords):
            return category
    
    return 'Other'

def parse_fallback_transaction(line):
    """Fallback parsing for lines that don't match standard patterns"""
    try:
        # Look for date-like patterns
        date_match = re.search(r'(\d{1,2}[/\-\.]\d{1,2}[/\-\.]\d{2,4})', line)
        if not date_match:
            return None
        
        date_str = date_match.group(1)
        date = parse_date_enhanced(date_str)
        if not date:
            return None
        
        # Look for amount at the end of line
        amount_match = re.search(r'([-+]?\d{1,3}(?:,\d{3})*\.?\d{0,2})\s*$', line)
        if not amount_match:
            return None
        
        amount_str = amount_match.group(1)
        amount = parse_amount_enhanced(amount_str)
        if amount is None:
            return None
        
        # Extract description (everything between date and amount)
        date_end = date_match.end()
        amount_start = amount_match.start()
        description = line[date_end:amount_start].strip()
        
        if not description:
            return None
        
        # Clean and categorize
        description = clean_description_enhanced(description)
        transaction_type = 'expense' if amount < 0 else 'income'
        amount = abs(amount)
        category = categorize_transaction_enhanced(description)
        
        return {
            'date': date,
            'description': description,
            'amount': amount,
            'type': transaction_type,
            'category': category,
            'source': 'pdf_import',
            'page': 0,
            'line': 0
        }
        
    except Exception as e:
        print(f"⚠️ Fallback parsing failed: {e}")
        return None

# ✅ NOW define the main extraction function (after all helpers)
def extract_transactions_from_pdf(pdf_file):
    """
    Enhanced PDF extraction for Indian bank statements
    Handles HDFC, ICICI, SBI, Axis, and other major Indian banks
    """
    transactions = []
    
    try:
        with pdfplumber.open(pdf_file) as pdf:
            print(f"📄 Processing PDF with {len(pdf.pages)} pages")
            
            for page_num, page in enumerate(pdf.pages):
                print(f"🔍 Analyzing page {page_num + 1}...")
                
                # Extract text with better configuration for bank statements
                text = page.extract_text(
                    x_tolerance=2,
                    y_tolerance=2,
                    keep_blank_chars=False,
                    use_text_flow=True
                )
                
                if not text:
                    print(f"❌ No text found on page {page_num + 1}")
                    continue
                
                print(f"📝 Found text on page {page_num + 1}, length: {len(text)}")
                
                # Process text line by line
                lines = text.split('\n')
                print(f"📋 Processing {len(lines)} lines on page {page_num + 1}")
                
                # Enhanced patterns for Indian bank statements
                patterns = [
                    # Pattern 1: Date - Description - Amount (DD/MM/YYYY or MM/DD/YYYY)
                    r'(\d{1,2}[/\-\.]\d{1,2}[/\-\.]\d{2,4})\s+(.+?)\s+([-+]?\d{1,3}(?:,\d{3})*\.?\d{0,2})\s*$',
                    
                    # Pattern 2: Date - Amount - Description
                    r'(\d{1,2}[/\-\.]\d{1,2}[/\-\.]\d{2,4})\s+([-+]?\d{1,3}(?:,\d{3})*\.?\d{0,2})\s+(.+)$',
                    
                    # Pattern 3: Indian format with narration
                    r'(\d{1,2}[/\-\.]\d{1,2}[/\-\.]\d{2,4})\s+(\d{1,2}[/\-\.]\d{1,2}[/\-\.]\d{2,4})?\s*(.+?)\s+([-+]?\d{1,3}(?:,\d{3})*\.?\d{0,2})\s*$',
                    
                    # Pattern 4: UPI transactions
                    r'(\d{1,2}[/\-\.]\d{1,2}[/\-\.]\d{2,4})\s+(UPI|IMPS|NEFT|RTGS)\s*(.+?)\s+([-+]?\d{1,3}(?:,\d{3})*\.?\d{0,2})',
                    
                    # Pattern 5: Withdrawal/Deposit format
                    r'(\d{1,2}[/\-\.]\d{1,2}[/\-\.]\d{2,4})\s+(W/D|DEP|WD|CR|DR)\s*(.+?)\s+([-+]?\d{1,3}(?:,\d{3})*\.?\d{0,2})',
                ]
                
                page_transactions = []
                
                for i, line in enumerate(lines):
                    line = line.strip()
                    if not line or len(line) < 10:  # Skip very short lines
                        continue
                    
                    # Skip header/footer lines
                    if any(keyword in line.upper() for keyword in ['PAGE', 'DATE', 'DESCRIPTION', 'AMOUNT', 'BALANCE', 'STATEMENT']):
                        continue
                    
                    # Skip running balance lines
                    if any(keyword in line.upper() for keyword in ['OPENING BALANCE', 'CLOSING BALANCE', 'BALANCE FORWARD']):
                        continue
                    
                    print(f"🔎 Analyzing line {i+1}: {line[:80]}...")
                    
                    transaction_found = False
                    
                    for pattern_idx, pattern in enumerate(patterns):
                        matches = re.findall(pattern, line)
                        for match in matches:
                            try:
                                if len(match) == 3:
                                    date_str, desc, amount_str = match
                                elif len(match) == 4:
                                    # Handle 4-element matches (common in Indian formats)
                                    if 'UPI' in match[1].upper() or 'IMPS' in match[1].upper() or 'NEFT' in match[1].upper():
                                        date_str, _, desc, amount_str = match
                                    else:
                                        date_str, _, desc, amount_str = match
                                else:
                                    continue
                                
                                # Parse date
                                date = parse_date_enhanced(date_str)
                                if not date:
                                    continue
                                
                                # Parse amount with better handling
                                amount = parse_amount_enhanced(amount_str)
                                if amount is None:
                                    continue
                                
                                # Clean and categorize
                                description = clean_description_enhanced(desc)
                                transaction_type = 'expense' if amount < 0 else 'income'
                                amount = abs(amount)
                                category = categorize_transaction_enhanced(description)
                                
                                transaction = {
                                    'date': date,
                                    'description': description,
                                    'amount': amount,
                                    'type': transaction_type,
                                    'category': category,
                                    'source': 'pdf_import',
                                    'page': page_num + 1,
                                    'line': i + 1
                                }
                                
                                # Check for duplicates more strictly
                                is_duplicate = any(
                                    t['date'] == transaction['date'] and 
                                    t['description'] == transaction['description'] and 
                                    t['amount'] == transaction['amount']
                                    for t in page_transactions + transactions
                                )
                                
                                if not is_duplicate:
                                    page_transactions.append(transaction)
                                    transaction_found = True
                                    print(f"✅ Found transaction: {date.strftime('%d/%m/%Y')} | {description[:30]}... | ₹{amount} | {transaction_type}")
                                    break  # Break after first successful match
                                
                            except Exception as e:
                                print(f"⚠️ Error parsing transaction in pattern {pattern_idx}: {e}")
                                continue
                    
                    if not transaction_found:
                        # Try fallback parsing for difficult lines
                        fallback_transaction = parse_fallback_transaction(line)
                        if fallback_transaction:
                            page_transactions.append(fallback_transaction)
                
                transactions.extend(page_transactions)
                print(f"📊 Page {page_num + 1}: Found {len(page_transactions)} transactions")
            
            print(f"🎉 Total transactions extracted: {len(transactions)}")
            return transactions
            
    except Exception as e:
        print(f"❌ Error processing PDF: {str(e)}")
        import traceback
        traceback.print_exc()
        return []

# ✅ THEN add your API routes after all functions are defined
# =============================
# API ROUTES
# =============================

@transactions_bp.route('/test', methods=['GET'])
def test():
    """Test endpoint to verify API is working"""
    return jsonify({'message': 'Transactions API is working!'}), 200

@transactions_bp.route('/', methods=['GET'])
@jwt_required()
def get_transactions():
    """Get all transactions for the current user with pagination and filtering"""
    try:
        user_id = get_jwt_identity()
        db = get_db()
        print(f"📨 Fetching transactions for user: {user_id}")
        
        # Get query parameters
        limit = int(request.args.get('limit', 50))
        page = int(request.args.get('page', 1))
        category = request.args.get('category')
        transaction_type = request.args.get('type')
        start_date = request.args.get('start_date')
        end_date = request.args.get('end_date')
        
        # Build query
        query = {'user_id': ObjectId(user_id)}
        if category:
            query['category'] = category
        if transaction_type:
            query['type'] = transaction_type
        
        # Date range filter
        if start_date and end_date:
            try:
                start = datetime.fromisoformat(start_date.replace('Z', '+00:00'))
                end = datetime.fromisoformat(end_date.replace('Z', '+00:00'))
                query['date'] = {'$gte': start, '$lte': end}
            except ValueError:
                return jsonify({'error': 'Invalid date format. Use ISO format'}), 400
        
        # Get transactions with pagination
        transactions = list(db.transactions.find(query)
                          .sort('date', -1)
                          .skip((page - 1) * limit)
                          .limit(limit))
        
        # Convert ObjectId to string and format dates
        for transaction in transactions:
            transaction['_id'] = str(transaction['_id'])
            transaction['user_id'] = str(transaction['user_id'])
            if isinstance(transaction['date'], datetime):
                transaction['date'] = transaction['date'].isoformat()
        
        # Get total count for pagination
        total = db.transactions.count_documents(query)
        
        print(f"✅ Found {len(transactions)} transactions for user {user_id}")
        
        return jsonify({
            'transactions': transactions,
            'total': total,
            'page': page,
            'limit': limit,
            'total_pages': (total + limit - 1) // limit
        }), 200
        
    except Exception as e:
        print(f"❌ Error fetching transactions: {str(e)}")
        return jsonify({'error': str(e)}), 500

@transactions_bp.route('/', methods=['POST'])
@jwt_required()
def add_transaction():
    """Add a new transaction manually"""
    try:
        user_id = get_jwt_identity()
        db = get_db()
        data = request.get_json()
        print(f"📨 Adding transaction for user: {user_id}, Data: {data}")
        
        # Validate required fields
        required_fields = ['amount', 'category', 'type']
        for field in required_fields:
            if field not in data:
                return jsonify({'error': f'Missing required field: {field}'}), 400
        
        # Validate amount
        try:
            amount = float(data['amount'])
            if amount <= 0:
                return jsonify({'error': 'Amount must be positive'}), 400
        except ValueError:
            return jsonify({'error': 'Invalid amount format'}), 400
        
        # Parse date if provided, otherwise use current date
        transaction_date = datetime.utcnow()
        if 'date' in data and data['date']:
            try:
                transaction_date = datetime.fromisoformat(data['date'].replace('Z', '+00:00'))
            except ValueError:
                return jsonify({'error': 'Invalid date format. Use ISO format'}), 400
        
        # Create transaction
        transaction = {
            'user_id': ObjectId(user_id),
            'amount': amount,
            'category': data['category'],
            'description': data.get('description', ''),
            'type': data['type'],  # 'income' or 'expense'
            'date': transaction_date,
            'created_at': datetime.utcnow(),
            'source': data.get('source', 'manual')
        }
        
        # Insert transaction
        result = db.transactions.insert_one(transaction)
        transaction_id = str(result.inserted_id)
        
        print(f"✅ Transaction added successfully: {transaction_id}")
        
        # Prepare response
        transaction_response = {
            '_id': transaction_id,
            'user_id': user_id,
            'amount': transaction['amount'],
            'category': transaction['category'],
            'description': transaction['description'],
            'type': transaction['type'],
            'date': transaction['date'].isoformat(),
            'source': transaction['source']
        }
        
        return jsonify({
            'message': 'Transaction added successfully',
            'transaction': transaction_response
        }), 201
        
    except Exception as e:
        print(f"❌ Error adding transaction: {str(e)}")
        return jsonify({'error': str(e)}), 500

@transactions_bp.route('/<transaction_id>', methods=['GET'])
@jwt_required()
def get_transaction(transaction_id):
    """Get a specific transaction by ID"""
    try:
        user_id = get_jwt_identity()
        db = get_db()
        
        # Verify transaction exists and belongs to user
        transaction = db.transactions.find_one({
            '_id': ObjectId(transaction_id),
            'user_id': ObjectId(user_id)
        })
        
        if not transaction:
            return jsonify({'error': 'Transaction not found'}), 404
        
        # Convert ObjectId to string and format date
        transaction['_id'] = str(transaction['_id'])
        transaction['user_id'] = str(transaction['user_id'])
        if isinstance(transaction['date'], datetime):
            transaction['date'] = transaction['date'].isoformat()
        
        return jsonify({'transaction': transaction}), 200
        
    except Exception as e:
        print(f"❌ Error fetching transaction: {str(e)}")
        return jsonify({'error': str(e)}), 500

@transactions_bp.route('/<transaction_id>', methods=['PUT'])
@jwt_required()
def update_transaction(transaction_id):
    """Update a specific transaction"""
    try:
        user_id = get_jwt_identity()
        db = get_db()
        data = request.get_json()
        
        # Verify transaction exists and belongs to user
        existing_transaction = db.transactions.find_one({
            '_id': ObjectId(transaction_id),
            'user_id': ObjectId(user_id)
        })
        
        if not existing_transaction:
            return jsonify({'error': 'Transaction not found'}), 404
        
        # Build update data
        update_data = {'updated_at': datetime.utcnow()}
        if 'amount' in data:
            update_data['amount'] = float(data['amount'])
        if 'category' in data:
            update_data['category'] = data['category']
        if 'description' in data:
            update_data['description'] = data['description']
        if 'type' in data:
            update_data['type'] = data['type']
        if 'date' in data:
            try:
                update_data['date'] = datetime.fromisoformat(data['date'].replace('Z', '+00:00'))
            except ValueError:
                return jsonify({'error': 'Invalid date format. Use ISO format'}), 400
        
        # Update transaction
        result = db.transactions.update_one(
            {'_id': ObjectId(transaction_id)},
            {'$set': update_data}
        )
        
        if result.modified_count == 1:
            # Fetch updated transaction
            updated_transaction = db.transactions.find_one({'_id': ObjectId(transaction_id)})
            updated_transaction['_id'] = str(updated_transaction['_id'])
            updated_transaction['user_id'] = str(updated_transaction['user_id'])
            if isinstance(updated_transaction['date'], datetime):
                updated_transaction['date'] = updated_transaction['date'].isoformat()
            
            return jsonify({
                'message': 'Transaction updated successfully',
                'transaction': updated_transaction
            }), 200
        else:
            return jsonify({'error': 'Failed to update transaction'}), 500
            
    except Exception as e:
        print(f"❌ Error updating transaction: {str(e)}")
        return jsonify({'error': str(e)}), 500

@transactions_bp.route('/<transaction_id>', methods=['DELETE'])
@jwt_required()
def delete_transaction(transaction_id):
    """Delete a specific transaction"""
    try:
        user_id = get_jwt_identity()
        db = get_db()
        
        # Verify transaction exists and belongs to user
        transaction = db.transactions.find_one({
            '_id': ObjectId(transaction_id),
            'user_id': ObjectId(user_id)
        })
        
        if not transaction:
            return jsonify({'error': 'Transaction not found'}), 404
        
        # Delete transaction
        result = db.transactions.delete_one({'_id': ObjectId(transaction_id)})
        
        if result.deleted_count == 1:
            return jsonify({'message': 'Transaction deleted successfully'}), 200
        else:
            return jsonify({'error': 'Failed to delete transaction'}), 500
            
    except Exception as e:
        print(f"❌ Error deleting transaction: {str(e)}")
        return jsonify({'error': str(e)}), 500

@transactions_bp.route('/summary', methods=['GET'])
@jwt_required()
def get_summary():
    """Get monthly financial summary"""
    try:
        user_id = get_jwt_identity()
        db = get_db()
        print(f"📨 Fetching summary for user: {user_id}")
        
        # Get current month start and end
        now = datetime.utcnow()
        current_month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        next_month = current_month_start.replace(month=current_month_start.month + 1) if current_month_start.month < 12 else current_month_start.replace(year=current_month_start.year + 1, month=1)
        current_month_end = next_month - timedelta(days=1)
        
        # Pipeline for monthly summary
        pipeline = [
            {
                '$match': {
                    'user_id': ObjectId(user_id),
                    'date': {'$gte': current_month_start, '$lte': current_month_end}
                }
            },
            {
                '$group': {
                    '_id': '$type',
                    'total': {'$sum': '$amount'},
                    'count': {'$sum': 1}
                }
            }
        ]
        
        summary_data = list(db.transactions.aggregate(pipeline))
        print(f"📊 Summary data: {summary_data}")
        
        # Format response
        income_data = next((item for item in summary_data if item['_id'] == 'income'), None)
        expense_data = next((item for item in summary_data if item['_id'] == 'expense'), None)
        
        monthly_income = income_data['total'] if income_data else 0
        monthly_expenses = expense_data['total'] if expense_data else 0
        net_flow = monthly_income - monthly_expenses
        
        response_data = {
            'monthly_income': monthly_income,
            'monthly_expenses': monthly_expenses,
            'net_flow': net_flow,
            'period': {
                'start': current_month_start.isoformat(),
                'end': current_month_end.isoformat()
            }
        }
        
        print(f"✅ Summary calculated: {response_data}")
        
        return jsonify(response_data), 200
        
    except Exception as e:
        print(f"❌ Error fetching summary: {str(e)}")
        return jsonify({'error': str(e)}), 500

@transactions_bp.route('/categories', methods=['GET'])
@jwt_required()
def get_categories_summary():
    """Get category-wise spending breakdown"""
    try:
        user_id = get_jwt_identity()
        db = get_db()
        
        # Get current month
        now = datetime.utcnow()
        current_month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        next_month = current_month_start.replace(month=current_month_start.month + 1) if current_month_start.month < 12 else current_month_start.replace(year=current_month_start.year + 1, month=1)
        current_month_end = next_month - timedelta(days=1)
        
        # Pipeline for category breakdown
        pipeline = [
            {
                '$match': {
                    'user_id': ObjectId(user_id),
                    'type': 'expense',
                    'date': {'$gte': current_month_start, '$lte': current_month_end}
                }
            },
            {
                '$group': {
                    '_id': '$category',
                    'total': {'$sum': '$amount'},
                    'count': {'$sum': 1}
                }
            },
            {
                '$sort': {'total': -1}
            }
        ]
        
        category_data = list(db.transactions.aggregate(pipeline))
        
        # Format response
        categories = []
        for item in category_data:
            categories.append({
                'name': item['_id'],
                'amount': item['total'],
                'count': item['count']
            })
        
        return jsonify({'categories': categories}), 200
        
    except Exception as e:
        print(f"❌ Error fetching categories: {str(e)}")
        return jsonify({'error': str(e)}), 500

@transactions_bp.route('/upload-epassbook', methods=['POST'])
@jwt_required()
def upload_epassbook():
    """Upload and process bank statement PDF"""
    try:
        user_id = get_jwt_identity()
        db = get_db()
        
        if 'file' not in request.files:
            return jsonify({'error': 'No file provided'}), 400
        
        file = request.files['file']
        
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400
        
        if not file.filename.lower().endswith('.pdf'):
            return jsonify({'error': 'Only PDF files are supported'}), 400
        
        print(f"📁 Processing PDF upload for user: {user_id}, file: {file.filename}")
        
        # Extract transactions from PDF
        transactions_data = extract_transactions_from_pdf(file)
        
        if not transactions_data:
            return jsonify({'error': 'No transactions found in the PDF or unable to process the file'}), 400
        
        # Save transactions to database
        saved_transactions = []
        duplicate_count = 0
        
        for transaction_data in transactions_data:
            # Check for duplicate transactions
            existing_transaction = db.transactions.find_one({
                'user_id': ObjectId(user_id),
                'date': transaction_data['date'],
                'description': transaction_data['description'],
                'amount': transaction_data['amount']
            })
            
            if existing_transaction:
                duplicate_count += 1
                continue
            
            transaction = {
                'user_id': ObjectId(user_id),
                'amount': transaction_data['amount'],
                'category': transaction_data['category'],
                'description': transaction_data['description'],
                'type': transaction_data['type'],
                'date': transaction_data['date'],
                'source': 'pdf_import',
                'created_at': datetime.utcnow()
            }
            
            result = db.transactions.insert_one(transaction)
            transaction['_id'] = str(result.inserted_id)
            transaction['user_id'] = user_id
            if isinstance(transaction['date'], datetime):
                transaction['date'] = transaction['date'].isoformat()
            saved_transactions.append(transaction)
        
        print(f"✅ Successfully imported {len(saved_transactions)} transactions (skipped {duplicate_count} duplicates)")
        
        return jsonify({
            'message': f'Successfully imported {len(saved_transactions)} transactions',
            'imported_count': len(saved_transactions),
            'duplicate_count': duplicate_count,
            'transactions': saved_transactions
        }), 200
        
    except Exception as e:
        print(f"❌ Error uploading e-passbook: {str(e)}")
        return jsonify({'error': f'Failed to process PDF: {str(e)}'}), 500

@transactions_bp.route('/import-history', methods=['GET'])
@jwt_required()
def get_import_history():
    """Get history of PDF imported transactions"""
    try:
        user_id = get_jwt_identity()
        db = get_db()
        
        # Get query parameters
        limit = int(request.args.get('limit', 50))
        page = int(request.args.get('page', 1))
        
        # Get imported transactions
        imported_transactions = list(db.transactions.find({
            'user_id': ObjectId(user_id),
            'source': 'pdf_import'
        }).sort('date', -1)
          .skip((page - 1) * limit)
          .limit(limit))
        
        # Convert ObjectId to string and format dates
        for transaction in imported_transactions:
            transaction['_id'] = str(transaction['_id'])
            transaction['user_id'] = str(transaction['user_id'])
            if 'date' in transaction and isinstance(transaction['date'], datetime):
                transaction['date'] = transaction['date'].isoformat()
        
        # Get total count
        total_imported = db.transactions.count_documents({
            'user_id': ObjectId(user_id),
            'source': 'pdf_import'
        })
        
        return jsonify({
            'imported_transactions': imported_transactions,
            'total_imported': total_imported,
            'page': page,
            'total_pages': (total_imported + limit - 1) // limit
        }), 200
        
    except Exception as e:
        print(f"❌ Error fetching import history: {str(e)}")
        return jsonify({'error': str(e)}), 500

@transactions_bp.route('/analyze-pdf', methods=['POST'])
@jwt_required()
def analyze_pdf():
    """Analyze PDF without saving transactions - for preview purposes"""
    try:
        user_id = get_jwt_identity()
        
        if 'file' not in request.files:
            return jsonify({'error': 'No file provided'}), 400
        
        file = request.files['file']
        
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400
        
        if not file.filename.lower().endswith('.pdf'):
            return jsonify({'error': 'Only PDF files are supported'}), 400
        
        print(f"🔍 Analyzing PDF for user: {user_id}, file: {file.filename}")
        
        # Extract transactions from PDF
        transactions_data = extract_transactions_from_pdf(file)
        
        if not transactions_data:
            return jsonify({'error': 'No transactions found in the PDF or unable to process the file'}), 400
        
        # Calculate summary for preview
        total_income = sum(t['amount'] for t in transactions_data if t['type'] == 'income')
        total_expenses = sum(t['amount'] for t in transactions_data if t['type'] == 'expense')
        
        # Categorize expenses for preview
        category_breakdown = {}
        for transaction in transactions_data:
            if transaction['type'] == 'expense':
                category = transaction['category']
                if category not in category_breakdown:
                    category_breakdown[category] = 0
                category_breakdown[category] += transaction['amount']
        
        # Format response for preview
        preview_transactions = []
        for transaction in transactions_data[:10]:  # Limit preview to first 10 transactions
            preview_transactions.append({
                'date': transaction['date'].isoformat() if isinstance(transaction['date'], datetime) else transaction['date'],
                'description': transaction['description'],
                'amount': transaction['amount'],
                'type': transaction['type'],
                'category': transaction['category']
            })
        
        return jsonify({
            'analysis': {
                'total_transactions': len(transactions_data),
                'total_income': total_income,
                'total_expenses': total_expenses,
                'net_flow': total_income - total_expenses,
                'category_breakdown': category_breakdown
            },
            'preview_transactions': preview_transactions,
            'message': f'Found {len(transactions_data)} transactions in PDF'
        }), 200
        
    except Exception as e:
        print(f"❌ Error analyzing PDF: {str(e)}")
        return jsonify({'error': f'Failed to analyze PDF: {str(e)}'}), 500

@transactions_bp.route('/bulk-delete', methods=['POST'])
@jwt_required()
def bulk_delete_transactions():
    """Delete multiple transactions at once"""
    try:
        user_id = get_jwt_identity()
        db = get_db()
        data = request.get_json()
        
        if 'transaction_ids' not in data or not isinstance(data['transaction_ids'], list):
            return jsonify({'error': 'transaction_ids array is required'}), 400
        
        transaction_ids = [ObjectId(tid) for tid in data['transaction_ids']]
        
        # Verify all transactions belong to user and delete
        result = db.transactions.delete_many({
            '_id': {'$in': transaction_ids},
            'user_id': ObjectId(user_id)
        })
        
        return jsonify({
            'message': f'Successfully deleted {result.deleted_count} transactions',
            'deleted_count': result.deleted_count
        }), 200
        
    except Exception as e:
        print(f"❌ Error in bulk delete: {str(e)}")
        return jsonify({'error': str(e)}), 500

@transactions_bp.route('/stats', methods=['GET'])
@jwt_required()
def get_transaction_stats():
    """Get comprehensive transaction statistics"""
    try:
        user_id = get_jwt_identity()
        db = get_db()
        
        # Get date range from query params (default to current month)
        now = datetime.utcnow()
        start_date = request.args.get('start_date')
        end_date = request.args.get('end_date')
        
        if start_date and end_date:
            try:
                start = datetime.fromisoformat(start_date.replace('Z', '+00:00'))
                end = datetime.fromisoformat(end_date.replace('Z', '+00:00'))
            except ValueError:
                return jsonify({'error': 'Invalid date format'}), 400
        else:
            # Default to current month
            start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
            end = now
        
        # Pipeline for comprehensive stats
        pipeline = [
            {
                '$match': {
                    'user_id': ObjectId(user_id),
                    'date': {'$gte': start, '$lte': end}
                }
            },
            {
                '$facet': {
                    'total_stats': [
                        {
                            '$group': {
                                '_id': None,
                                'total_income': {
                                    '$sum': {
                                        '$cond': [{'$eq': ['$type', 'income']}, '$amount', 0]
                                    }
                                },
                                'total_expenses': {
                                    '$sum': {
                                        '$cond': [{'$eq': ['$type', 'expense']}, '$amount', 0]
                                    }
                                },
                                'transaction_count': {'$sum': 1},
                                'income_count': {
                                    '$sum': {
                                        '$cond': [{'$eq': ['$type', 'income']}, 1, 0]
                                    }
                                },
                                'expense_count': {
                                    '$sum': {
                                        '$cond': [{'$eq': ['$type', 'expense']}, 1, 0]
                                    }
                                }
                            }
                        }
                    ],
                    'daily_stats': [
                        {
                            '$group': {
                                '_id': {
                                    '$dateToString': {
                                        'format': '%Y-%m-%d',
                                        'date': '$date'
                                    }
                                },
                                'daily_income': {
                                    '$sum': {
                                        '$cond': [{'$eq': ['$type', 'income']}, '$amount', 0]
                                    }
                                },
                                'daily_expenses': {
                                    '$sum': {
                                        '$cond': [{'$eq': ['$type', 'expense']}, '$amount', 0]
                                    }
                                },
                                'transaction_count': {'$sum': 1}
                            }
                        },
                        {'$sort': {'_id': 1}}
                    ],
                    'category_stats': [
                        {
                            '$match': {'type': 'expense'}
                        },
                        {
                            '$group': {
                                '_id': '$category',
                                'total_spent': {'$sum': '$amount'},
                                'transaction_count': {'$sum': 1}
                            }
                        },
                        {'$sort': {'total_spent': -1}}
                    ]
                }
            }
        ]
        
        stats_data = list(db.transactions.aggregate(pipeline))[0]
        
        # Format response
        total_stats = stats_data['total_stats'][0] if stats_data['total_stats'] else {
            'total_income': 0,
            'total_expenses': 0,
            'transaction_count': 0,
            'income_count': 0,
            'expense_count': 0
        }
        
        response_data = {
            'period': {
                'start': start.isoformat(),
                'end': end.isoformat()
            },
            'totals': {
                'income': total_stats['total_income'],
                'expenses': total_stats['total_expenses'],
                'net_flow': total_stats['total_income'] - total_stats['total_expenses'],
                'transaction_count': total_stats['transaction_count'],
                'income_count': total_stats['income_count'],
                'expense_count': total_stats['expense_count']
            },
            'daily_breakdown': stats_data['daily_stats'],
            'category_breakdown': stats_data['category_stats']
        }
        
        return jsonify(response_data), 200
        
    except Exception as e:
        print(f"❌ Error fetching transaction stats: {str(e)}")
        return jsonify({'error': str(e)}), 500