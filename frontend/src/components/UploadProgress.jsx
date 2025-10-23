import React from 'react';
import {
  Box,
  LinearProgress,
  Typography,
  Paper,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Chip,
  CircularProgress,
} from '@mui/material';
import { CheckCircle, Error, Description, TrendingUp, TrendingDown } from '@mui/icons-material';

const UploadProgress = ({ progress, importedTransactions, isProcessing, error }) => {
  if (error) {
    return (
      <Paper sx={{ p: 3, bgcolor: 'error.light', color: 'white' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
          <Error />
          <Typography variant="h6">Upload Failed</Typography>
        </Box>
        <Typography>{error}</Typography>
      </Paper>
    );
  }

  if (isProcessing) {
    return (
      <Paper sx={{ p: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
          <CircularProgress size={24} />
          <Typography variant="h6">Processing PDF...</Typography>
        </Box>
        <LinearProgress variant="determinate" value={progress} sx={{ mb: 2 }} />
        <Typography variant="body2" color="textSecondary">
          Extracting transactions from your bank statement
        </Typography>
      </Paper>
    );
  }

  if (importedTransactions && importedTransactions.length > 0) {
    return (
      <Paper sx={{ p: 3, bgcolor: 'success.light', color: 'white' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
          <CheckCircle />
          <Typography variant="h6">
            Successfully Imported {importedTransactions.length} Transactions
          </Typography>
        </Box>
        
        <List dense sx={{ maxHeight: 200, overflow: 'auto', bgcolor: 'rgba(255,255,255,0.1)', borderRadius: 1 }}>
          {importedTransactions.slice(0, 5).map((transaction, index) => (
            <ListItem key={index} sx={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
              <ListItemIcon sx={{ minWidth: 32, color: 'white' }}>
                {transaction.type === 'income' ? <TrendingUp /> : <TrendingDown />}
              </ListItemIcon>
              <ListItemText
                primary={
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="body2" sx={{ fontWeight: 'medium' }}>
                      {transaction.description}
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                      {transaction.type === 'income' ? '+' : '-'}₹{transaction.amount}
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
                    <Typography variant="caption" sx={{ opacity: 0.8 }}>
                      {transaction.date ? new Date(transaction.date).toLocaleDateString() : 'Recent'}
                    </Typography>
                  </Box>
                }
              />
            </ListItem>
          ))}
          {importedTransactions.length > 5 && (
            <ListItem>
              <Typography variant="body2" sx={{ fontStyle: 'italic', opacity: 0.8 }}>
                ... and {importedTransactions.length - 5} more transactions
              </Typography>
            </ListItem>
          )}
        </List>
      </Paper>
    );
  }

  return null;
};

export default UploadProgress;