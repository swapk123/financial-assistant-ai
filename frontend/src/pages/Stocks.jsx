import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  Chip,
  Button,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  LinearProgress,
  IconButton,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Avatar,
} from '@mui/material';
import { 
  TrendingUp, 
  TrendingDown, 
  Add, 
  Delete,
  Search,
  AccountBalanceWallet,
  ShowChart
} from '@mui/icons-material';
import { useStocks } from '../context/AuthContext';

const Stocks = () => {
  const [portfolio, setPortfolio] = useState([]);
  const [summary, setSummary] = useState({ 
    total_value: 0, 
    total_investment: 0, 
    total_gain_loss: 0, 
    total_gain_loss_percentage: 0 
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openDialog, setOpenDialog] = useState(false);
  const [searchDialog, setSearchDialog] = useState(false);
  const [trendingStocks, setTrendingStocks] = useState([]);
  const [searchResult, setSearchResult] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);

  const [newStock, setNewStock] = useState({
    symbol: '',
    quantity: '',
    purchase_price: ''
  });

  const { 
    getStockPortfolio, 
    addStock, 
    deleteStock, 
    searchStock, 
    getTrendingStocks 
  } = useStocks();

  useEffect(() => {
    fetchPortfolio();
    fetchTrendingStocks();
    
    // Refresh data every 30 seconds for live updates
    const interval = setInterval(() => {
      fetchPortfolio();
    }, 30000);
    
    return () => clearInterval(interval);
  }, []);

  const fetchPortfolio = async () => {
    try {
      setLoading(true);
      const result = await getStockPortfolio();
      if (result.success) {
        setPortfolio(result.data.portfolio);
        setSummary(result.data.summary);
      } else {
        setError(result.error);
      }
    } catch (error) {
      setError('Failed to fetch portfolio data');
    } finally {
      setLoading(false);
    }
  };

  const fetchTrendingStocks = async () => {
    const result = await getTrendingStocks();
    if (result.success) {
      setTrendingStocks(result.data.trending_stocks);
    }
  };

  const handleAddStock = async () => {
    try {
      const result = await addStock(newStock);
      if (result.success) {
        setOpenDialog(false);
        setNewStock({ symbol: '', quantity: '', purchase_price: '' });
        fetchPortfolio();
      } else {
        setError(result.error);
      }
    } catch (error) {
      setError('Failed to add stock');
    }
  };

  const handleDeleteStock = async (stockId) => {
    if (window.confirm('Are you sure you want to delete this stock?')) {
      const result = await deleteStock(stockId);
      if (result.success) {
        fetchPortfolio();
      } else {
        setError(result.error);
      }
    }
  };

  const handleSearchStock = async (symbol) => {
    if (!symbol) return;
    
    setSearchLoading(true);
    const result = await searchStock(symbol);
    setSearchLoading(false);
    
    if (result.success) {
      setSearchResult(result.data);
      setNewStock({
        ...newStock,
        symbol: result.data.symbol,
        purchase_price: result.data.current_price
      });
    } else {
      setError(result.error);
    }
  };

  if (loading) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography variant="h4" gutterBottom>Stock Portfolio</Typography>
        <LinearProgress />
        <Typography sx={{ mt: 2 }}>Loading live market data...</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Box>
          <Typography variant="h4" gutterBottom>
            Stock Portfolio
          </Typography>
          <Typography variant="subtitle1" color="textSecondary">
            Live Market Data • Real-time Updates
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Button 
            variant="outlined" 
            startIcon={<Search />}
            onClick={() => setSearchDialog(true)}
          >
            Search Stock
          </Button>
          <Button 
            variant="contained" 
            startIcon={<Add />}
            onClick={() => setOpenDialog(true)}
          >
            Add Stock
          </Button>
        </Box>
      </Box>
      
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      
      {/* Portfolio Summary Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} md={3}>
          <Card sx={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white' }}>
            <CardContent>
              <AccountBalanceWallet sx={{ fontSize: 40, mb: 1 }} />
              <Typography variant="h6" gutterBottom>Portfolio Value</Typography>
              <Typography variant="h4" gutterBottom>
                ${summary.total_value.toLocaleString()}
              </Typography>
              <Typography variant="body2">
                {portfolio.length} holdings
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} md={3}>
          <Card>
            <CardContent>
              <ShowChart sx={{ fontSize: 40, color: 'primary.main', mb: 1 }} />
              <Typography variant="h6" gutterBottom>Total Investment</Typography>
              <Typography variant="h4" color="primary" gutterBottom>
                ${summary.total_investment.toLocaleString()}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} md={3}>
          <Card>
            <CardContent>
              {summary.total_gain_loss >= 0 ? (
                <TrendingUp sx={{ fontSize: 40, color: 'success.main', mb: 1 }} />
              ) : (
                <TrendingDown sx={{ fontSize: 40, color: 'error.main', mb: 1 }} />
              )}
              <Typography variant="h6" gutterBottom>Total Gain/Loss</Typography>
              <Typography 
                variant="h4" 
                color={summary.total_gain_loss >= 0 ? 'success.main' : 'error.main'}
                gutterBottom
              >
                ${Math.abs(summary.total_gain_loss).toLocaleString()}
              </Typography>
              <Chip
                icon={summary.total_gain_loss >= 0 ? <TrendingUp /> : <TrendingDown />}
                label={`${summary.total_gain_loss >= 0 ? '+' : ''}${summary.total_gain_loss_percentage.toFixed(2)}%`}
                color={summary.total_gain_loss >= 0 ? "success" : "error"}
                size="small"
              />
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} md={3}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>Performance</Typography>
              <Typography 
                variant="h4" 
                color={summary.total_gain_loss_percentage >= 0 ? 'success.main' : 'error.main'}
                gutterBottom
              >
                {summary.total_gain_loss_percentage >= 0 ? '+' : ''}{summary.total_gain_loss_percentage.toFixed(2)}%
              </Typography>
              <Typography variant="body2" color="textSecondary">
                Since inception
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Portfolio Table */}
      <Card sx={{ mb: 4 }}>
        <CardContent>
          <Typography variant="h5" gutterBottom>
            Your Holdings
          </Typography>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Stock</TableCell>
                  <TableCell align="right">Quantity</TableCell>
                  <TableCell align="right">Avg Cost</TableCell>
                  <TableCell align="right">Current Price</TableCell>
                  <TableCell align="right">Market Value</TableCell>
                  <TableCell align="right">Gain/Loss</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {portfolio.map((stock) => (
                  <TableRow key={stock._id} hover>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Avatar sx={{ bgcolor: 'primary.main', width: 32, height: 32 }}>
                          {stock.symbol[0]}
                        </Avatar>
                        <Box>
                          <Typography variant="subtitle1">{stock.symbol}</Typography>
                          <Typography variant="body2" color="textSecondary">
                            {stock.company_name}
                          </Typography>
                        </Box>
                      </Box>
                    </TableCell>
                    <TableCell align="right">{stock.quantity}</TableCell>
                    <TableCell align="right">${stock.purchase_price}</TableCell>
                    <TableCell align="right">${stock.current_price}</TableCell>
                    <TableCell align="right">${stock.current_value.toLocaleString()}</TableCell>
                    <TableCell align="right">
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1 }}>
                        {stock.gain_loss >= 0 ? (
                          <TrendingUp color="success" fontSize="small" />
                        ) : (
                          <TrendingDown color="error" fontSize="small" />
                        )}
                        <Typography 
                          color={stock.gain_loss >= 0 ? 'success.main' : 'error.main'}
                        >
                          ${Math.abs(stock.gain_loss).toLocaleString()} ({stock.gain_loss_percentage.toFixed(2)}%)
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell align="right">
                      <IconButton 
                        color="error" 
                        onClick={() => handleDeleteStock(stock._id)}
                        size="small"
                      >
                        <Delete />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          
          {portfolio.length === 0 && (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              <Typography variant="h6" color="textSecondary">
                No stocks in your portfolio
              </Typography>
              <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
                Add your first stock to start tracking
              </Typography>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Trending Stocks */}
      {trendingStocks.length > 0 && (
        <Card>
          <CardContent>
            <Typography variant="h5" gutterBottom>
              Trending Stocks
            </Typography>
            <Grid container spacing={2}>
              {trendingStocks.map((stock, index) => (
                <Grid item xs={12} sm={6} md={3} key={index}>
                  <Paper sx={{ p: 2, textAlign: 'center' }} variant="outlined">
                    <Typography variant="h6" gutterBottom>
                      {stock.symbol}
                    </Typography>
                    <Typography variant="body2" color="textSecondary" gutterBottom>
                      {stock.name}
                    </Typography>
                    <Typography variant="h6" gutterBottom>
                      ${stock.current_price}
                    </Typography>
                    <Chip
                      icon={stock.change_percentage >= 0 ? <TrendingUp /> : <TrendingDown />}
                      label={`${stock.change_percentage >= 0 ? '+' : ''}${stock.change_percentage.toFixed(2)}%`}
                      color={stock.change_percentage >= 0 ? "success" : "error"}
                      size="small"
                    />
                  </Paper>
                </Grid>
              ))}
            </Grid>
          </CardContent>
        </Card>
      )}

      {/* Add Stock Dialog */}
      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add New Stock to Portfolio</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Stock Symbol"
            fullWidth
            value={newStock.symbol}
            onChange={(e) => setNewStock({...newStock, symbol: e.target.value.toUpperCase()})}
            sx={{ mb: 2 }}
          />
          <TextField
            margin="dense"
            label="Quantity"
            type="number"
            fullWidth
            value={newStock.quantity}
            onChange={(e) => setNewStock({...newStock, quantity: e.target.value})}
            sx={{ mb: 2 }}
          />
          <TextField
            margin="dense"
            label="Purchase Price per Share"
            type="number"
            fullWidth
            value={newStock.purchase_price}
            onChange={(e) => setNewStock({...newStock, purchase_price: e.target.value})}
            inputProps={{ step: "0.01" }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button onClick={handleAddStock} variant="contained" disabled={!newStock.symbol || !newStock.quantity}>
            Add to Portfolio
          </Button>
        </DialogActions>
      </Dialog>

      {/* Search Stock Dialog */}
      <Dialog open={searchDialog} onClose={() => setSearchDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Search Stock</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Enter Stock Symbol"
            fullWidth
            onChange={(e) => handleSearchStock(e.target.value)}
            placeholder="e.g., AAPL, GOOGL, TSLA"
            sx={{ mb: 2 }}
          />
          
          {searchLoading && <LinearProgress />}
          
          {searchResult && (
            <Card variant="outlined" sx={{ mt: 2 }}>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  {searchResult.symbol} - {searchResult.name}
                </Typography>
                <Typography variant="h4" color="primary" gutterBottom>
                  ${searchResult.current_price}
                </Typography>
                <Chip
                  icon={searchResult.change >= 0 ? <TrendingUp /> : <TrendingDown />}
                  label={`${searchResult.change >= 0 ? '+' : ''}${searchResult.change_percentage.toFixed(2)}%`}
                  color={searchResult.change >= 0 ? "success" : "error"}
                />
                <Box sx={{ mt: 2 }}>
                  <Typography variant="body2">
                    Sector: {searchResult.sector}
                  </Typography>
                  <Typography variant="body2">
                    Previous Close: ${searchResult.previous_close}
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSearchDialog(false)}>Close</Button>
          {searchResult && (
            <Button 
              variant="contained" 
              onClick={() => {
                setSearchDialog(false);
                setOpenDialog(true);
              }}
            >
              Add to Portfolio
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Stocks;