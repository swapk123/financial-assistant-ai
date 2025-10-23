import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  TextField,
  Button,
  MenuItem,
  Typography,
  Paper,
  Grid,
  Alert,
  Snackbar,
  CircularProgress,
  Container,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Tabs,
  Tab,
  List,
  ListItem,
  ListItemText,
  Chip,
  IconButton,
  LinearProgress,
  Stepper,
  Step,
  StepLabel,
} from '@mui/material';
import { useAuth } from '../context/AuthContext';
import { api } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { 
  AccountBalanceWallet, 
  Upload, 
  CheckCircle, 
  ReceiptLong,
  CloudUpload,
  AddCard,
  Category,
  Description,
  History,
  Visibility,
  Close,
  PictureAsPdf,
  Analytics,
  FileUpload,
  AutoAwesome
} from '@mui/icons-material';

const AddTransaction = () => {
  const [transaction, setTransaction] = useState({
    amount: '',
    category: '',
    description: '',
    type: 'expense'
  });
  const [loading, setLoading] = useState(false);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [importedTransactions, setImportedTransactions] = useState([]);
  const [importHistory, setImportHistory] = useState([]);
  const [viewImportDialog, setViewImportDialog] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  const [debugInfo, setDebugInfo] = useState('');
  const [uploadStep, setUploadStep] = useState(0); // 0: idle, 1: uploading, 2: processing, 3: complete

  const navigate = useNavigate();
  const { currentUser } = useAuth();

  const categories = [
    'Groceries',
    'Salary',
    'Rent',
    'Entertainment',
    'Transportation',
    'Healthcare',
    'Dining',
    'Shopping',
    'Utilities',
    'Investment',
    'Education',
    'Travel',
    'Insurance',
    'Bank Charges',
    'EMI',
    'Other'
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      console.log('Adding transaction:', transaction);
      
      const response = await api.post('/api/transactions/', transaction);
      
      setMessage('Transaction added successfully!');
      setSnackbarOpen(true);
      
      // Reset form
      setTransaction({ 
        amount: '', 
        category: '', 
        description: '', 
        type: 'expense' 
      });
      
      // Redirect to dashboard after 2 seconds
      setTimeout(() => {
        navigate('/dashboard');
      }, 2000);
      
    } catch (error) {
      console.error('Transaction error:', error);
      const errorMessage = error.response?.data?.error || 'Failed to add transaction. Please try again.';
      setError(errorMessage);
      setSnackbarOpen(true);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setTransaction({
      ...transaction,
      [e.target.name]: e.target.value
    });
  };

  const handleUploadEpassbook = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    setUploadLoading(true);
    setUploadStep(1); // Uploading
    setError('');
    setUploadProgress(0);
    setImportedTransactions([]);
    setDebugInfo('');

    try {
      console.log('Uploading PDF:', file.name);
      
      const formData = new FormData();
      formData.append('file', file);

      // Simulate progress for better UX
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => {
          if (prev >= 40) {
            clearInterval(progressInterval);
            return 40;
          }
          return prev + 10;
        });
      }, 200);

      const response = await api.post('/api/transactions/upload-epassbook', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setUploadProgress(Math.min(percentCompleted, 40)); // Cap at 40% for upload phase
        },
      });

      clearInterval(progressInterval);
      setUploadStep(2); // Processing
      setUploadProgress(60);

      // Simulate processing progress
      const processingInterval = setInterval(() => {
        setUploadProgress(prev => {
          if (prev >= 90) {
            clearInterval(processingInterval);
            return 90;
          }
          return prev + 10;
        });
      }, 300);

      // Wait for the actual response
      const { message, transactions, imported_count } = response.data;
      
      clearInterval(processingInterval);
      setUploadProgress(100);
      setUploadStep(3); // Complete

      setImportedTransactions(transactions);
      setMessage(`✅ ${message}`);
      setSnackbarOpen(true);

      // Clear file input
      event.target.value = '';

      // Auto-refresh dashboard data after 3 seconds
      setTimeout(() => {
        navigate('/dashboard');
      }, 3000);

    } catch (error) {
      console.error('Upload error:', error);
      const errorMessage = error.response?.data?.error || 'Failed to process PDF file. Please try again.';
      const debugInfo = error.response?.data?.debug_info || '';
      
      setError(errorMessage);
      setDebugInfo(debugInfo);
      setSnackbarOpen(true);
      setUploadStep(0); // Reset on error
    } finally {
      setUploadLoading(false);
      setTimeout(() => {
        setUploadProgress(0);
        setUploadStep(0);
      }, 2000);
    }
  };

  const handleViewImportHistory = async () => {
    try {
      const response = await api.get('/api/transactions/import-history');
      setImportHistory(response.data.imported_transactions || []);
      setViewImportDialog(true);
    } catch (error) {
      console.error('Error fetching import history:', error);
      setError('Failed to load import history');
      setSnackbarOpen(true);
    }
  };

  const handleSnackbarClose = () => {
    setSnackbarOpen(false);
    setError('');
    setDebugInfo('');
  };

  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue);
  };

  const formatRupees = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const UploadProgressComponent = () => {
    if (uploadLoading) {
      const steps = ['Uploading PDF', 'Processing Data', 'Import Complete'];
      
      return (
        <Paper sx={{ p: 3, mb: 2, bgcolor: 'info.light' }}>
          <Stepper activeStep={uploadStep} sx={{ mb: 3 }}>
            {steps.map((label) => (
              <Step key={label}>
                <StepLabel>{label}</StepLabel>
              </Step>
            ))}
          </Stepper>
          
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
            <CircularProgress size={24} />
            <Typography variant="h6" fontWeight="bold">
              {uploadStep === 1 && 'Uploading PDF...'}
              {uploadStep === 2 && 'Extracting transactions...'}
              {uploadStep === 3 && 'Import complete!'}
            </Typography>
          </Box>
          
          <LinearProgress 
            variant="determinate" 
            value={uploadProgress} 
            sx={{ mb: 2, height: 8, borderRadius: 4 }}
          />
          
          <Typography variant="body2" color="textSecondary">
            {uploadStep === 1 && 'Uploading your bank statement...'}
            {uploadStep === 2 && 'Analyzing transactions and categorizing...'}
            {uploadStep === 3 && 'Transactions successfully imported!'}
          </Typography>
        </Paper>
      );
    }

    if (importedTransactions.length > 0) {
      return (
        <Paper sx={{ p: 3, mb: 2, bgcolor: 'success.light', color: 'white' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
            <CheckCircle />
            <Typography variant="h6" fontWeight="bold">
              Successfully Imported {importedTransactions.length} Transactions
            </Typography>
          </Box>
          
          <List dense sx={{ maxHeight: 200, overflow: 'auto', bgcolor: 'rgba(255,255,255,0.1)', borderRadius: 1 }}>
            {importedTransactions.slice(0, 5).map((transaction, index) => (
              <ListItem key={index} sx={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                <ListItemText
                  primary={
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Typography variant="body2" sx={{ fontWeight: 'medium', color: 'white' }}>
                        {transaction.description}
                      </Typography>
                      <Typography 
                        variant="body2" 
                        sx={{ 
                          fontWeight: 'bold',
                          color: transaction.type === 'income' ? '#4caf50' : '#f44336'
                        }}
                      >
                        {transaction.type === 'income' ? '+' : '-'}{formatRupees(transaction.amount)}
                      </Typography>
                    </Box>
                  }
                  secondary={
                    <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
                      <Chip 
                        label={transaction.category} 
                        size="small" 
                        sx={{ 
                          bgcolor: 'rgba(255,255,255,0.2)', 
                          color: 'white',
                          height: 20,
                          fontSize: '0.7rem'
                        }} 
                      />
                      <Typography variant="caption" sx={{ opacity: 0.8, color: 'white' }}>
                        {transaction.date ? new Date(transaction.date).toLocaleDateString() : 'Recent'}
                      </Typography>
                    </Box>
                  }
                />
              </ListItem>
            ))}
            {importedTransactions.length > 5 && (
              <ListItem>
                <Typography variant="body2" sx={{ fontStyle: 'italic', opacity: 0.8, color: 'white' }}>
                  ... and {importedTransactions.length - 5} more transactions
                </Typography>
              </ListItem>
            )}
          </List>
          
          <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
            <Button
              variant="contained"
              onClick={() => navigate('/dashboard')}
              sx={{ flex: 1, bgcolor: 'white', color: 'success.main', fontWeight: 'bold' }}
            >
              View Dashboard
            </Button>
            <Button
              variant="outlined"
              onClick={() => setImportedTransactions([])}
              sx={{ 
                borderColor: 'white', 
                color: 'white',
                '&:hover': {
                  borderColor: 'white',
                  bgcolor: 'rgba(255,255,255,0.1)'
                }
              }}
            >
              Upload Another
            </Button>
          </Box>
        </Paper>
      );
    }

    return null;
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box sx={{ textAlign: 'center', mb: 4 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 2 }}>
          <AccountBalanceWallet sx={{ fontSize: 48, color: 'primary.main', mr: 2 }} />
          <Typography variant="h3" fontWeight="bold" color="primary">
            Add Transaction
          </Typography>
        </Box>
        <Typography variant="h6" color="textSecondary">
          Track your income and expenses manually or upload bank statements
        </Typography>
      </Box>

      <Grid container spacing={3}>
        {/* Manual Entry Form */}
        <Grid item xs={12} md={7}>
          <Card sx={{ borderRadius: 3, boxShadow: 3, height: 'fit-content' }}>
            <CardContent sx={{ p: 4 }}>
              <Typography variant="h5" fontWeight="bold" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
                <ReceiptLong sx={{ mr: 1 }} />
                Manual Entry
              </Typography>
              <Typography variant="body2" color="textSecondary" sx={{ mb: 3 }}>
                Add individual transactions quickly
              </Typography>
              
              <form onSubmit={handleSubmit}>
                <Grid container spacing={3}>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label="Amount (₹)"
                      type="number"
                      name="amount"
                      value={transaction.amount}
                      onChange={handleChange}
                      required
                      inputProps={{ 
                        step: "0.01",
                        min: "0.01" 
                      }}
                      placeholder="0.00"
                    />
                  </Grid>
                  
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      select
                      label="Type"
                      name="type"
                      value={transaction.type}
                      onChange={handleChange}
                      required
                    >
                      <MenuItem value="income">💰 Income</MenuItem>
                      <MenuItem value="expense">💸 Expense</MenuItem>
                    </TextField>
                  </Grid>

                  <Grid item xs={12}>
                    <TextField
                      fullWidth
                      select
                      label="Category"
                      name="category"
                      value={transaction.category}
                      onChange={handleChange}
                      required
                    >
                      {categories.map((category) => (
                        <MenuItem key={category} value={category}>
                          {category}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Grid>

                  <Grid item xs={12}>
                    <TextField
                      fullWidth
                      label="Description (Optional)"
                      name="description"
                      value={transaction.description}
                      onChange={handleChange}
                      multiline
                      rows={2}
                      placeholder="Add a note about this transaction (e.g., 'Lunch at restaurant', 'Salary credit')"
                    />
                  </Grid>
                </Grid>

                <Button 
                  type="submit" 
                  variant="contained" 
                  fullWidth
                  sx={{ 
                    mt: 3, 
                    py: 1.5,
                    fontSize: '1.1rem',
                    fontWeight: 'bold',
                    background: 'linear-gradient(45deg, #1976d2, #00bcd4)',
                  }}
                  disabled={loading}
                  startIcon={loading ? <CircularProgress size={20} /> : <CheckCircle />}
                >
                  {loading ? 'Adding Transaction...' : 'Add Transaction'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </Grid>

        {/* Upload E-Passbook */}
        <Grid item xs={12} md={5}>
          <Card sx={{ borderRadius: 3, boxShadow: 3 }}>
            <CardContent sx={{ p: 4 }}>
              <Typography variant="h5" fontWeight="bold" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
                <CloudUpload sx={{ mr: 1 }} />
                Bulk Upload
              </Typography>
              <Typography variant="body2" color="textSecondary" sx={{ mb: 3 }}>
                Upload bank statements for automatic transaction detection
              </Typography>
              
              {/* Upload Progress Component */}
              <UploadProgressComponent />

              {/* Upload Area */}
              {!uploadLoading && importedTransactions.length === 0 && (
                <>
                  <Paper
                    sx={{
                      p: 4,
                      textAlign: 'center',
                      border: '2px dashed',
                      borderColor: uploadLoading ? 'text.disabled' : 'primary.main',
                      borderRadius: 3,
                      cursor: uploadLoading ? 'not-allowed' : 'pointer',
                      bgcolor: uploadLoading ? 'action.disabled' : 'action.hover',
                      transition: 'all 0.3s',
                      opacity: uploadLoading ? 0.6 : 1,
                      '&:hover': {
                        borderColor: uploadLoading ? 'text.disabled' : 'primary.dark',
                        bgcolor: uploadLoading ? 'action.disabled' : 'action.selected',
                        transform: uploadLoading ? 'none' : 'translateY(-2px)'
                      }
                    }}
                    onClick={() => !uploadLoading && document.getElementById('file-input').click()}
                  >
                    <FileUpload sx={{ fontSize: 48, color: uploadLoading ? 'text.disabled' : 'primary.main', mb: 2 }} />
                    <Typography variant="h6" gutterBottom color={uploadLoading ? 'text.disabled' : 'primary'}>
                      {uploadLoading ? 'Processing...' : 'Upload Bank Statement'}
                    </Typography>
                    <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
                      Click to upload your PDF bank statement
                    </Typography>
                    <Typography variant="caption" color="textSecondary">
                      Supported: PDF files • Automatic transaction detection
                    </Typography>
                    <input
                      id="file-input"
                      type="file"
                      accept=".pdf"
                      style={{ display: 'none' }}
                      onChange={handleUploadEpassbook}
                      disabled={uploadLoading}
                    />
                  </Paper>

                  {/* Debug Info */}
                  {debugInfo && (
                    <Paper sx={{ p: 2, mt: 2, bgcolor: 'warning.light' }}>
                      <Typography variant="body2" color="warning.dark">
                        <strong>Note:</strong> {debugInfo}
                      </Typography>
                    </Paper>
                  )}
                </>
              )}

              {/* Action Buttons */}
              <Box sx={{ mt: 2, display: 'flex', gap: 1 }}>
                <Button
                  variant="outlined"
                  startIcon={<History />}
                  onClick={handleViewImportHistory}
                  fullWidth
                  sx={{ borderRadius: 2 }}
                >
                  View Import History
                </Button>
              </Box>

              {/* Features List */}
              <Box sx={{ mt: 3, p: 2, bgcolor: 'success.light', borderRadius: 2 }}>
                <Typography variant="body2" sx={{ fontWeight: 'bold', mb: 1, color: 'white' }}>
                  <AutoAwesome sx={{ fontSize: 16, mr: 0.5 }} />
                  AI-Powered Features:
                </Typography>
                <Box component="ul" sx={{ pl: 2, m: 0 }}>
                  {[
                    "Automatically extracts transactions from Indian bank statements",
                    "Smart categorization for Indian spending patterns",
                    "Supports HDFC, ICICI, SBI, Axis, and other major banks",
                    "Handles UPI, IMPS, NEFT, RTGS transactions",
                    "Real-time dashboard updates"
                  ].map((feature, index) => (
                    <Typography key={index} variant="body2" component="li" sx={{ color: 'white', fontSize: '0.8rem', mb: 0.5 }}>
                      {feature}
                    </Typography>
                  ))}
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Import History Dialog */}
      <Dialog 
        open={viewImportDialog} 
        onClose={() => setViewImportDialog(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <History />
            Import History
          </Box>
          <IconButton onClick={() => setViewImportDialog(false)}>
            <Close />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Tabs value={activeTab} onChange={handleTabChange} sx={{ mb: 2 }}>
            <Tab label="Recent Imports" />
            <Tab label="Statistics" />
          </Tabs>

          {activeTab === 0 && (
            <Box>
              {importHistory.length === 0 ? (
                <Box sx={{ textAlign: 'center', py: 4 }}>
                  <PictureAsPdf sx={{ fontSize: 48, color: 'text.secondary', mb: 2 }} />
                  <Typography color="textSecondary">
                    No import history found
                  </Typography>
                </Box>
              ) : (
                <List>
                  {importHistory.map((transaction, index) => (
                    <ListItem key={index} divider>
                      <ListItemText
                        primary={
                          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Typography variant="body1" fontWeight="medium">
                              {transaction.description}
                            </Typography>
                            <Typography 
                              variant="body1" 
                              color={transaction.type === 'income' ? 'success.main' : 'error.main'}
                              fontWeight="bold"
                            >
                              {transaction.type === 'income' ? '+' : '-'}{formatRupees(transaction.amount)}
                            </Typography>
                          </Box>
                        }
                        secondary={
                          <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
                            <Chip label={transaction.category} size="small" />
                            <Typography variant="caption">
                              {new Date(transaction.date).toLocaleDateString()}
                            </Typography>
                          </Box>
                        }
                      />
                    </ListItem>
                  ))}
                </List>
              )}
            </Box>
          )}

          {activeTab === 1 && (
            <Box>
              <Typography variant="h6" gutterBottom>
                Import Statistics
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <Paper sx={{ p: 2, textAlign: 'center' }}>
                    <Typography variant="h4" color="primary">
                      {importHistory.length}
                    </Typography>
                    <Typography variant="body2">Total Imported</Typography>
                  </Paper>
                </Grid>
                <Grid item xs={6}>
                  <Paper sx={{ p: 2, textAlign: 'center' }}>
                    <Typography variant="h4" color="success.main">
                      {importHistory.filter(t => t.type === 'income').length}
                    </Typography>
                    <Typography variant="body2">Income Transactions</Typography>
                  </Paper>
                </Grid>
                <Grid item xs={6}>
                  <Paper sx={{ p: 2, textAlign: 'center' }}>
                    <Typography variant="h4" color="error.main">
                      {importHistory.filter(t => t.type === 'expense').length}
                    </Typography>
                    <Typography variant="body2">Expense Transactions</Typography>
                  </Paper>
                </Grid>
                <Grid item xs={6}>
                  <Paper sx={{ p: 2, textAlign: 'center' }}>
                    <Typography variant="h4" color="info.main">
                      {new Set(importHistory.map(t => t.category)).size}
                    </Typography>
                    <Typography variant="body2">Categories Used</Typography>
                  </Paper>
                </Grid>
              </Grid>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewImportDialog(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Success/Error Snackbar */}
      <Snackbar 
        open={snackbarOpen} 
        autoHideDuration={6000} 
        onClose={handleSnackbarClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert 
          onClose={handleSnackbarClose} 
          severity={error ? "error" : "success"}
          sx={{ width: '100%' }}
        >
          {error || message}
          {debugInfo && (
            <Typography variant="body2" sx={{ mt: 1 }}>
              {debugInfo}
            </Typography>
          )}
        </Alert>
      </Snackbar>
    </Container>
  );
};

export default AddTransaction;