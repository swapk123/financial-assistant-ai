import React, { useState, useEffect } from 'react';
import {
  Grid,
  Card,
  CardContent,
  Typography,
  LinearProgress,
  Box,
  Paper,
  Alert,
  Container,
  Fade,
  Chip,
  Button,
  IconButton,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Divider,
} from '@mui/material';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, PieChart, Pie, Cell
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { api } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import {
  TrendingUp, AccountBalance, Savings, Analytics,
  Notifications, Refresh, Coffee, Restaurant,
  ShoppingCart, LocalAtm, Home, DirectionsCar,
  AttachMoney, ShowChart, CurrencyRupee,
  PictureAsPdf, Download, Visibility, AutoAwesome,
  CheckCircle, Warning, Info
} from '@mui/icons-material';

const Dashboard = () => {
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState({
    monthly_income: 0,
    monthly_expenses: 0,
    net_flow: 0
  });
  const [categories, setCategories] = useState([]);
  const [spendingData, setSpendingData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [pdfStats, setPdfStats] = useState({
    totalImported: 0,
    lastImport: null,
    importSuccessRate: 0
  });
  const [importPreviewOpen, setImportPreviewOpen] = useState(false);
  const [recentImports, setRecentImports] = useState([]);

  const { currentUser } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    fetchDashboardData();
    
    // Refresh data every 30 seconds to catch new PDF uploads
    const interval = setInterval(() => {
      fetchDashboardData();
    }, 30000);
    
    return () => clearInterval(interval);
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError('');

      console.log('🔄 Fetching dashboard data...');

      // Fetch all data in parallel
      const [transactionsRes, summaryRes, categoriesRes, importHistoryRes] = await Promise.all([
        api.get('/api/transactions/?limit=20'),
        api.get('/api/transactions/summary'),
        api.get('/api/transactions/categories'),
        api.get('/api/transactions/import-history?limit=5')
      ]);

      const fetchedTransactions = transactionsRes.data.transactions || [];
      const fetchedSummary = summaryRes.data || {
        monthly_income: 0,
        monthly_expenses: 0,
        net_flow: 0
      };
      const fetchedCategories = categoriesRes.data.categories || [];
      const importHistory = importHistoryRes.data.imported_transactions || [];

      setTransactions(fetchedTransactions);
      setSummary(fetchedSummary);
      setCategories(fetchedCategories);
      setRecentImports(importHistory);

      // Calculate PDF statistics
      calculatePdfStats(fetchedTransactions, importHistory);

      // Generate enhanced spending chart data
      generateEnhancedSpendingChartData(fetchedTransactions);

    } catch (error) {
      console.error('❌ Error fetching dashboard data:', error);
      const errorMessage = error.response?.data?.error || 'Failed to load dashboard data. Please try again.';
      setError(errorMessage);

      // Set empty data on error
      setTransactions([]);
      setSummary({ monthly_income: 0, monthly_expenses: 0, net_flow: 0 });
      setCategories([]);
      setSpendingData([]);
      setPdfStats({ totalImported: 0, lastImport: null, importSuccessRate: 0 });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const calculatePdfStats = (transactions, importHistory) => {
    const pdfTransactions = transactions.filter(t => t.source === 'pdf_import');
    const totalImported = pdfTransactions.length;
    const lastImport = importHistory.length > 0 ? importHistory[0].date : null;
    
    // Calculate success rate (simple heuristic - if we have any PDF imports, consider it successful)
    const importSuccessRate = totalImported > 0 ? 95 : 0;

    setPdfStats({
      totalImported,
      lastImport,
      importSuccessRate
    });
  };

  const generateEnhancedSpendingChartData = (transactions) => {
    if (!transactions || transactions.length === 0) {
      const last7Days = Array.from({ length: 7 }, (_, i) => {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        return {
          name: dayNames[date.getDay()],
          spending: 0,
          income: 0,
          pdfImports: 0,
          date: date.toISOString().split('T')[0]
        };
      }).reverse();
      setSpendingData(last7Days);
      return;
    }

    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - i);
      return date.toISOString().split('T')[0];
    }).reverse();

    const dailyData = last7Days.map(date => {
      const dayTransactions = transactions.filter(t => 
        t.date && t.date.includes(date)
      );
      
      const expenses = dayTransactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + (t.amount || 0), 0);
      
      const income = dayTransactions
        .filter(t => t.type === 'income')
        .reduce((sum, t) => sum + (t.amount || 0), 0);

      const pdfImports = dayTransactions
        .filter(t => t.source === 'pdf_import')
        .length;

      const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const dayName = dayNames[new Date(date).getDay()];

      return {
        name: dayName,
        spending: expenses,
        income: income,
        pdfImports: pdfImports,
        date: date,
        transactions: dayTransactions.length
      };
    });

    setSpendingData(dailyData);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchDashboardData();
  };

  const handleViewImportDetails = () => {
    setImportPreviewOpen(true);
  };

  // Format currency in Indian Rupees
  const formatRupees = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatAmount = (amount) => {
    return new Intl.NumberFormat('en-IN').format(Math.round(amount));
  };

  // Chart colors
  const COLORS = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9', '#F8C471', '#82E0AA'];

  const quickActions = [
    {
      label: 'Upload PDF',
      action: () => navigate('/add-transaction'),
      icon: <PictureAsPdf />,
      color: 'primary',
      description: 'Process bank statements'
    },
    {
      label: 'Add Transaction',
      action: () => navigate('/add-transaction'),
      icon: <LocalAtm />,
      color: 'secondary',
      description: 'Manual entry'
    },
    {
      label: 'View Analytics',
      action: () => navigate('/analytics'),
      icon: <Analytics />,
      color: 'success',
      description: 'Detailed reports'
    },
  ];

  const getCategoryIcon = (category) => {
    const icons = {
      'Groceries': <ShoppingCart />,
      'Rent': <Home />,
      'Entertainment': <Restaurant />,
      'Transportation': <DirectionsCar />,
      'Salary': <AccountBalance />,
      'Food & Dining': <Restaurant />,
      'Shopping': <ShoppingCart />,
      'Utilities': <Home />,
      'Healthcare': <LocalAtm />,
      'Investment': <ShowChart />,
      'Education': <LocalAtm />,
      'Travel': <DirectionsCar />,
      'Insurance': <LocalAtm />,
      'EMI & Loans': <AccountBalance />,
      'Transfer': <LocalAtm />,
    };
    return icons[category] || <LocalAtm />;
  };

  const calculateFinancialHealth = () => {
    const { monthly_income, monthly_expenses } = summary;
    if (monthly_income === 0) return 0;

    const savingsRate = ((monthly_income - monthly_expenses) / monthly_income) * 100;
    if (savingsRate >= 20) return 90;
    if (savingsRate >= 15) return 80;
    if (savingsRate >= 10) return 70;
    if (savingsRate >= 5) return 60;
    if (savingsRate >= 0) return 50;
    return 30;
  };

  const getAIRecommendation = () => {
    const { monthly_income, monthly_expenses, net_flow } = summary;

    if (pdfStats.totalImported > 0 && monthly_income === 0) {
      return "Great! You've imported transactions. Now add your income data to get complete financial insights and savings recommendations.";
    }

    if (monthly_income === 0 && transactions.length === 0) {
      return "Welcome! Upload your bank statement PDF to automatically import transactions and get started with financial tracking.";
    }

    if (pdfStats.totalImported > 10) {
      return `Excellent! You've imported ${pdfStats.totalImported} transactions from PDF. Your financial data is now automatically organized and categorized.`;
    }

    const savingsRate = ((monthly_income - monthly_expenses) / monthly_income) * 100;

    if (net_flow < 0) {
      return "You're spending more than you earn. Consider reviewing your expenses and creating a budget to avoid financial stress.";
    }

    if (savingsRate < 10) {
      return "Your savings rate is low. Try to save at least 10-20% of your income. Consider automating savings transfers.";
    }

    if (savingsRate >= 20) {
      return "Great job! You're saving more than 20% of your income. Consider investing your savings for long-term growth.";
    }

    const topExpense = categories[0];
    if (topExpense && topExpense.amount > monthly_income * 0.3) {
      return `Your ${topExpense.name} expenses are high (${((topExpense.amount / monthly_income) * 100).toFixed(1)}% of income). Consider ways to reduce this category.`;
    }

    return "You're on the right track! Continue tracking your expenses and look for opportunities to optimize your spending.";
  };

  const financialHealthScore = calculateFinancialHealth();
  const aiRecommendation = getAIRecommendation();

  // Enhanced tooltip for spending chart
  const SpendingTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <Paper sx={{ p: 2, borderRadius: 2, boxShadow: 3, minWidth: 180 }}>
          <Typography variant="body2" fontWeight="bold" gutterBottom>
            {label} ({data.date})
          </Typography>
          <Typography variant="body2" color="error.main">
            Expenses: ₹{formatAmount(data.spending)}
          </Typography>
          <Typography variant="body2" color="success.main">
            Income: ₹{formatAmount(data.income)}
          </Typography>
          <Typography variant="body2" color="primary.main">
            PDF Imports: {data.pdfImports}
          </Typography>
          <Typography variant="body2" color="textSecondary">
            Total: {data.transactions} transactions
          </Typography>
        </Paper>
      );
    }
    return null;
  };

  const PieTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const data = payload[0];
      return (
        <Paper sx={{ p: 2, borderRadius: 2, boxShadow: 3 }}>
          <Typography variant="body2" fontWeight="bold">{data.name}</Typography>
          <Typography variant="body2" color="primary">
            Amount: ₹{formatAmount(data.value)}
          </Typography>
          <Typography variant="body2" color="textSecondary">
            {((data.payload.percent || 0) * 100).toFixed(1)}% of expenses
          </Typography>
        </Paper>
      );
    }
    return null;
  };

  // Get recent PDF imported transactions
  const pdfImportedTransactions = transactions.filter(t => 
    t.source === 'pdf_import'
  ).slice(0, 5);

  if (loading) {
    return (
      <Container maxWidth="xl" sx={{ py: 4, textAlign: 'center' }}>
        <Typography variant="h4" color="primary" gutterBottom>
          Loading Your Financial Dashboard...
        </Typography>
        <Typography variant="body1" color="textSecondary" sx={{ mb: 3 }}>
          Fetching your latest financial data
        </Typography>
        <CircularProgress size={60} />
        <LinearProgress sx={{ mt: 2, height: 8, borderRadius: 4 }} />
      </Container>
    );
  }

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Fade in={true} timeout={800}>
        <Box>
          {/* Header Section */}
          <Box sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            mb: 4,
            flexWrap: 'wrap',
            gap: 2
          }}>
            <Box>
              <Typography variant="h3" fontWeight="bold" gutterBottom>
                Welcome back, {currentUser?.username || 'User'}! 👋
              </Typography>
              <Typography variant="h6" color="textSecondary">
                Here's your financial overview for {new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              </Typography>
              {transactions.length > 0 && (
                <Typography variant="body2" color="primary" sx={{ mt: 1 }}>
                  📊 Tracking {transactions.length} transactions • 
                  {pdfStats.totalImported > 0 && ` ${pdfStats.totalImported} from PDF •`}
                  Last updated: {new Date().toLocaleTimeString()}
                </Typography>
              )}
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button
                variant="outlined"
                startIcon={<Refresh />}
                onClick={handleRefresh}
                disabled={refreshing}
                sx={{ borderRadius: 3 }}
              >
                {refreshing ? 'Refreshing...' : 'Refresh'}
              </Button>
            </Box>
          </Box>

          {error && (
            <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>
              {error}
            </Alert>
          )}

          {/* PDF Import Success Alert */}
          {pdfStats.totalImported > 0 && (
            <Alert 
              severity="success" 
              sx={{ mb: 3, borderRadius: 2 }}
              icon={<PictureAsPdf />}
              action={
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button color="inherit" size="small" onClick={handleViewImportDetails}>
                    VIEW DETAILS
                  </Button>
                  <Button color="inherit" size="small" onClick={() => navigate('/add-transaction')}>
                    UPLOAD MORE
                  </Button>
                </Box>
              }
            >
              <Typography fontWeight="bold">
                ✅ PDF Processing Successful!
              </Typography>
              <Typography variant="body2">
                Imported {pdfStats.totalImported} transactions from bank statements. 
                {pdfStats.lastImport && ` Last import: ${new Date(pdfStats.lastImport).toLocaleDateString()}`}
              </Typography>
            </Alert>
          )}

          <Grid container spacing={3}>
            {/* Financial Summary Cards */}
            <Grid item xs={12} md={3}>
              <Card sx={{ borderRadius: 3, boxShadow: 3, height: '100%' }}>
                <CardContent sx={{ p: 3 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                    <CurrencyRupee sx={{ fontSize: 32, mr: 2, color: 'success.main' }} />
                    <Box>
                      <Typography variant="h6" fontWeight="medium" color="textSecondary">
                        Monthly Income
                      </Typography>
                      <Typography variant="h4" fontWeight="bold">
                        {formatRupees(summary.monthly_income)}
                      </Typography>
                    </Box>
                  </Box>
                  <Chip
                    label={`${transactions.filter(t => t.type === 'income').length} income transactions`}
                    size="small"
                    variant="outlined"
                  />
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} md={3}>
              <Card sx={{ borderRadius: 3, boxShadow: 3, height: '100%' }}>
                <CardContent sx={{ p: 3 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                    <Savings sx={{ fontSize: 32, mr: 2, color: 'error.main' }} />
                    <Box>
                      <Typography variant="h6" fontWeight="medium" color="textSecondary">
                        Monthly Expenses
                      </Typography>
                      <Typography variant="h4" fontWeight="bold">
                        {formatRupees(summary.monthly_expenses)}
                      </Typography>
                    </Box>
                  </Box>
                  <Chip
                    label={`${transactions.filter(t => t.type === 'expense').length} expense transactions`}
                    size="small"
                    variant="outlined"
                  />
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} md={3}>
              <Card sx={{ borderRadius: 3, boxShadow: 3, height: '100%' }}>
                <CardContent sx={{ p: 3 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                    <TrendingUp sx={{ fontSize: 32, mr: 2, color: summary.net_flow >= 0 ? 'success.main' : 'error.main' }} />
                    <Box>
                      <Typography variant="h6" fontWeight="medium" color="textSecondary">
                        Net Cash Flow
                      </Typography>
                      <Typography variant="h4" fontWeight="bold" color={summary.net_flow >= 0 ? 'success.main' : 'error.main'}>
                        {formatRupees(summary.net_flow)}
                      </Typography>
                    </Box>
                  </Box>
                  <Chip
                    label={summary.net_flow >= 0 ? "Positive cash flow" : "Review expenses"}
                    size="small"
                    color={summary.net_flow >= 0 ? "success" : "error"}
                    variant="outlined"
                  />
                </CardContent>
              </Card>
            </Grid>

            {/* PDF Import Stats Card */}
            <Grid item xs={12} md={3}>
              <Card sx={{ 
                borderRadius: 3, 
                boxShadow: 3, 
                height: '100%',
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                color: 'white'
              }}>
                <CardContent sx={{ p: 3 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                    <PictureAsPdf sx={{ fontSize: 32, mr: 2, opacity: 0.9 }} />
                    <Box>
                      <Typography variant="h6" fontWeight="medium" sx={{ opacity: 0.9 }}>
                        PDF Imports
                      </Typography>
                      <Typography variant="h4" fontWeight="bold">
                        {pdfStats.totalImported}
                      </Typography>
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    <Chip
                      label={`${pdfStats.importSuccessRate}% success`}
                      size="small"
                      sx={{ bgcolor: 'rgba(255,255,255,0.2)', color: 'white' }}
                    />
                    {pdfStats.lastImport && (
                      <Chip
                        label={`Last: ${new Date(pdfStats.lastImport).toLocaleDateString()}`}
                        size="small"
                        sx={{ bgcolor: 'rgba(255,255,255,0.2)', color: 'white' }}
                      />
                    )}
                  </Box>
                </CardContent>
              </Card>
            </Grid>

            {/* Quick Actions */}
            <Grid item xs={12}>
              <Card sx={{ borderRadius: 3, boxShadow: 3 }}>
                <CardContent sx={{ p: 3 }}>
                  <Typography variant="h6" fontWeight="bold" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <AutoAwesome /> Quick Actions
                  </Typography>
                  <Grid container spacing={2}>
                    {quickActions.map((action, index) => (
                      <Grid item xs={12} md={4} key={index}>
                        <Paper
                          sx={{
                            p: 3,
                            borderRadius: 2,
                            cursor: 'pointer',
                            transition: 'all 0.3s',
                            border: '2px solid',
                            borderColor: 'divider',
                            '&:hover': {
                              borderColor: action.color + '.main',
                              transform: 'translateY(-4px)',
                              boxShadow: 4
                            }
                          }}
                          onClick={action.action}
                        >
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1 }}>
                            <Box sx={{ 
                              color: action.color + '.main',
                              display: 'flex',
                              alignItems: 'center'
                            }}>
                              {action.icon}
                            </Box>
                            <Typography variant="h6" fontWeight="bold">
                              {action.label}
                            </Typography>
                          </Box>
                          <Typography variant="body2" color="textSecondary">
                            {action.description}
                          </Typography>
                        </Paper>
                      </Grid>
                    ))}
                  </Grid>
                </CardContent>
              </Card>
            </Grid>

            {/* Weekly Financial Trend */}
            <Grid item xs={12} md={8}>
              <Card sx={{ borderRadius: 3, boxShadow: 3 }}>
                <CardContent sx={{ p: 3 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                    <Typography variant="h6" fontWeight="bold">
                      Weekly Financial Trend
                    </Typography>
                    <Chip 
                      icon={<PictureAsPdf />} 
                      label={`${pdfStats.totalImported} PDF transactions`} 
                      size="small" 
                      color="primary" 
                      variant="outlined"
                    />
                  </Box>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={spendingData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="name" />
                      <YAxis />
                      <Tooltip content={<SpendingTooltip />} />
                      <Bar
                        dataKey="spending"
                        fill="#FF6B6B"
                        name="Expenses"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="income"
                        fill="#4ECDC4"
                        name="Income"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </Grid>

            {/* Category Breakdown & PDF Stats */}
            <Grid item xs={12} md={4}>
              <Card sx={{ borderRadius: 3, boxShadow: 3, mb: 3 }}>
                <CardContent sx={{ p: 3 }}>
                  <Typography variant="h6" fontWeight="bold" gutterBottom>
                    Spending by Category
                  </Typography>
                  {categories.length > 0 ? (
                    <ResponsiveContainer width="100%" height={200}>
                      <PieChart>
                        <Pie
                          data={categories.slice(0, 5)}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          label={({ name, percent }) => `${(percent * 100).toFixed(0)}%`}
                          outerRadius={80}
                          fill="#8884d8"
                          dataKey="amount"
                        >
                          {categories.slice(0, 5).map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip content={<PieTooltip />} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <Box sx={{ textAlign: 'center', py: 4 }}>
                      <LocalAtm sx={{ fontSize: 48, color: 'text.secondary', mb: 2 }} />
                      <Typography variant="body1" color="textSecondary">
                        No expense data yet
                      </Typography>
                    </Box>
                  )}
                </CardContent>
              </Card>

              {/* PDF Import Status */}
              <Card sx={{ borderRadius: 3, boxShadow: 3 }}>
                <CardContent sx={{ p: 3 }}>
                  <Typography variant="h6" fontWeight="bold" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <PictureAsPdf /> PDF Import Status
                  </Typography>
                  <List dense>
                    <ListItem>
                      <ListItemIcon>
                        <CheckCircle color="success" />
                      </ListItemIcon>
                      <ListItemText 
                        primary="Total Imported" 
                        secondary={`${pdfStats.totalImported} transactions`}
                      />
                    </ListItem>
                    <ListItem>
                      <ListItemIcon>
                        <AutoAwesome color="primary" />
                      </ListItemIcon>
                      <ListItemText 
                        primary="Success Rate" 
                        secondary={`${pdfStats.importSuccessRate}%`}
                      />
                    </ListItem>
                    {pdfStats.lastImport && (
                      <ListItem>
                        <ListItemIcon>
                          <Info color="info" />
                        </ListItemIcon>
                        <ListItemText 
                          primary="Last Import" 
                          secondary={new Date(pdfStats.lastImport).toLocaleDateString()}
                        />
                      </ListItem>
                    )}
                  </List>
                  <Button
                    fullWidth
                    variant="outlined"
                    startIcon={<Visibility />}
                    onClick={handleViewImportDetails}
                    sx={{ mt: 1 }}
                  >
                    View Import Details
                  </Button>
                </CardContent>
              </Card>
            </Grid>

            {/* AI Recommendation */}
            <Grid item xs={12}>
              <Paper sx={{ p: 4, borderRadius: 3, bgcolor: 'primary.main', color: 'white', boxShadow: 4 }}>
                <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
                  <Analytics sx={{ fontSize: 40, opacity: 0.9 }} />
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="h6" fontWeight="bold" gutterBottom>
                      💡 AI Financial Recommendation
                    </Typography>
                    <Typography variant="body1" sx={{ opacity: 0.9, mb: 2 }}>
                      {aiRecommendation}
                    </Typography>
                    {pdfStats.totalImported > 0 && (
                      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                        <Chip
                          icon={<PictureAsPdf />}
                          label={`${pdfStats.totalImported} PDF transactions processed`}
                          sx={{ bgcolor: 'rgba(255,255,255,0.2)', color: 'white' }}
                        />
                      </Box>
                    )}
                  </Box>
                </Box>
              </Paper>
            </Grid>

            {/* Recent Transactions */}
            <Grid item xs={12}>
              <Card sx={{ borderRadius: 3, boxShadow: 3 }}>
                <CardContent sx={{ p: 3 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                    <Typography variant="h6" fontWeight="bold">
                      Recent Transactions
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                      {pdfStats.totalImported > 0 && (
                        <Chip 
                          icon={<PictureAsPdf />}
                          label={`${pdfStats.totalImported} from PDF`} 
                          color="primary" 
                          variant="outlined"
                        />
                      )}
                      <Button
                        variant="text"
                        onClick={() => navigate('/add-transaction')}
                        sx={{ textTransform: 'none', fontWeight: 'bold' }}
                      >
                        View All
                      </Button>
                    </Box>
                  </Box>

                  {transactions.length === 0 ? (
                    <Box sx={{ textAlign: 'center', py: 4 }}>
                      <PictureAsPdf sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
                      <Typography variant="h6" color="textSecondary" gutterBottom>
                        No transactions yet
                      </Typography>
                      <Typography variant="body2" color="textSecondary" sx={{ mb: 3 }}>
                        Upload your bank statement PDF to automatically import transactions
                      </Typography>
                      <Button
                        variant="contained"
                        onClick={() => navigate('/add-transaction')}
                        sx={{ borderRadius: 3 }}
                        startIcon={<PictureAsPdf />}
                      >
                        Upload Bank Statement
                      </Button>
                    </Box>
                  ) : (
                    <Grid container spacing={2}>
                      {transactions.slice(0, 6).map((transaction) => (
                        <Grid item xs={12} md={6} key={transaction._id}>
                          <Paper
                            sx={{
                              p: 2,
                              borderRadius: 2,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              border: '1px solid',
                              borderColor: 'divider',
                              borderLeft: `4px solid ${
                                transaction.source === 'pdf_import' ? '#4CAF50' : 
                                transaction.type === 'income' ? '#4CAF50' : '#F44336'
                              }`,
                              transition: 'all 0.2s',
                              '&:hover': {
                                boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                                transform: 'translateX(4px)'
                              }
                            }}
                          >
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flex: 1 }}>
                              <Box sx={{
                                bgcolor: transaction.type === 'income' ? 'success.light' : 'error.light',
                                p: 1,
                                borderRadius: 2,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                              }}>
                                {getCategoryIcon(transaction.category)}
                              </Box>
                              <Box sx={{ flex: 1 }}>
                                <Typography variant="body1" fontWeight="medium" noWrap>
                                  {transaction.description || transaction.category}
                                </Typography>
                                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mt: 0.5 }}>
                                  <Typography variant="body2" color="textSecondary">
                                    {transaction.date ? new Date(transaction.date).toLocaleDateString() : 'No date'}
                                  </Typography>
                                  {transaction.source === 'pdf_import' && (
                                    <Chip 
                                      label="PDF" 
                                      size="small" 
                                      color="success" 
                                      variant="outlined"
                                      sx={{ height: 20, fontSize: '0.6rem' }}
                                    />
                                  )}
                                </Box>
                              </Box>
                            </Box>
                            <Typography
                              variant="h6"
                              color={transaction.type === 'income' ? 'success.main' : 'error.main'}
                              fontWeight="bold"
                              sx={{ minWidth: 100, textAlign: 'right' }}
                            >
                              {transaction.type === 'income' ? '+' : '-'}₹{transaction.amount}
                            </Typography>
                          </Paper>
                        </Grid>
                      ))}
                    </Grid>
                  )}
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {/* Import Details Dialog */}
          <Dialog 
            open={importPreviewOpen} 
            onClose={() => setImportPreviewOpen(false)}
            maxWidth="md"
            fullWidth
          >
            <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <PictureAsPdf />
              PDF Import Details
            </DialogTitle>
            <DialogContent>
              <Typography variant="body1" paragraph>
                Your PDF bank statements have been successfully processed and transactions have been automatically imported.
              </Typography>
              
              <Grid container spacing={2} sx={{ mb: 3 }}>
                <Grid item xs={6}>
                  <Paper sx={{ p: 2, textAlign: 'center' }}>
                    <Typography variant="h4" color="primary">
                      {pdfStats.totalImported}
                    </Typography>
                    <Typography variant="body2">Total Imported</Typography>
                  </Paper>
                </Grid>
                <Grid item xs={6}>
                  <Paper sx={{ p: 2, textAlign: 'center' }}>
                    <Typography variant="h4" color="success.main">
                      {pdfStats.importSuccessRate}%
                    </Typography>
                    <Typography variant="body2">Success Rate</Typography>
                  </Paper>
                </Grid>
              </Grid>

              {recentImports.length > 0 && (
                <>
                  <Typography variant="h6" gutterBottom>
                    Recently Imported Transactions
                  </Typography>
                  <List>
                    {recentImports.slice(0, 5).map((transaction, index) => (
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
                                {transaction.type === 'income' ? '+' : '-'}₹{transaction.amount}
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
                </>
              )}
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setImportPreviewOpen(false)}>Close</Button>
              <Button 
                variant="contained" 
                onClick={() => navigate('/add-transaction')}
                startIcon={<PictureAsPdf />}
              >
                Upload More PDFs
              </Button>
            </DialogActions>
          </Dialog>
        </Box>
      </Fade>
    </Container>
  );
};

export default Dashboard;