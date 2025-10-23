import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  Grid,
  Paper,
  LinearProgress,
  Slider,
  Alert,
} from '@mui/material';
import { useAuth } from '../context/AuthContext';

const WhatIfPlanner = () => {
  const [savingsIncrease, setSavingsIncrease] = useState(100);
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const { currentUser } = useAuth();

  const runAnalysis = async () => {
    setLoading(true);
    try {
      // Simulate API call
      setTimeout(() => {
        setAnalysis({
          new_goal_date: '-3 months',
          projected_wealth_increase: '+$' + (savingsIncrease * 12 * 5), // 5 years projection
          recommendations: [
            `Save $${savingsIncrease} more per month`,
            'Reduce dining out by 20%',
            'Consider high-yield savings account',
            'Review subscription services'
          ]
        });
        setLoading(false);
      }, 2000);
    } catch (error) {
      console.error('Error running analysis:', error);
      setLoading(false);
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>
        "What If" Financial Planner
      </Typography>
      <Typography variant="subtitle1" color="textSecondary" gutterBottom>
        See how small changes can impact your financial future
      </Typography>
      
      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Scenario Input
              </Typography>
              
              <Box sx={{ mb: 3 }}>
                <Typography gutterBottom>
                  Additional Monthly Savings: ${savingsIncrease}
                </Typography>
                <Slider
                  value={savingsIncrease}
                  onChange={(e, newValue) => setSavingsIncrease(newValue)}
                  min={0}
                  max={1000}
                  step={50}
                  valueLabelDisplay="auto"
                  sx={{ mb: 2 }}
                />
              </Box>

              <TextField
                fullWidth
                label="Additional Monthly Savings ($)"
                type="number"
                value={savingsIncrease}
                onChange={(e) => setSavingsIncrease(Number(e.target.value))}
                margin="normal"
              />

              <Button
                variant="contained"
                onClick={runAnalysis}
                disabled={loading}
                sx={{ mt: 2 }}
                size="large"
                fullWidth
              >
                {loading ? 'Analyzing...' : 'Run What-If Analysis'}
              </Button>
            </CardContent>
          </Card>
        </Grid>

        {analysis && (
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Analysis Results
                </Typography>
                
                <Paper sx={{ p: 2, bgcolor: 'success.light', color: 'white', mb: 2 }}>
                  <Typography variant="body1">
                    🎯 New Goal Date: {analysis.new_goal_date}
                  </Typography>
                  <Typography variant="h6">
                    💰 Projected Wealth: {analysis.projected_wealth_increase}
                  </Typography>
                </Paper>

                <Typography variant="h6" gutterBottom>
                  AI Recommendations:
                </Typography>
                {analysis.recommendations.map((rec, index) => (
                  <Paper key={index} sx={{ p: 1, mb: 1, bgcolor: 'action.hover' }}>
                    <Typography>✅ {rec}</Typography>
                  </Paper>
                ))}
              </CardContent>
            </Card>
          </Grid>
        )}

        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Current Financial Snapshot
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={4}>
                  <Typography>Groceries $120</Typography>
                  <LinearProgress variant="determinate" value={40} sx={{ height: 8, borderRadius: 4 }} />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Typography>Salary $2500</Typography>
                  <LinearProgress variant="determinate" value={100} color="success" sx={{ height: 8, borderRadius: 4 }} />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Typography>Rent $800</Typography>
                  <LinearProgress variant="determinate" value={60} color="error" sx={{ height: 8, borderRadius: 4 }} />
                </Grid>
              </Grid>
              
              <Box sx={{ mt: 2, display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                <Button variant="contained" color="primary">
                  Confirm & Add
                </Button>
                <Button variant="outlined">
                  Update Data
                </Button>
                <Button variant="text" color="secondary">
                  View Detailed Report
                </Button>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default WhatIfPlanner;