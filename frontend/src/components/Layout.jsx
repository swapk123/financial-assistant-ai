import React from 'react';
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  Container,
  Box,
  useScrollTrigger,
  Slide,
  CssBaseline,
} from '@mui/material';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AccountBalanceWallet, TrendingUp, Add, Analytics } from '@mui/icons-material';

// Hide app bar on scroll
function HideOnScroll(props) {
  const { children } = props;
  const trigger = useScrollTrigger();

  return (
    <Slide appear={false} direction="down" in={!trigger}>
      {children}
    </Slide>
  );
}

const Layout = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser, logout } = useAuth();

  const menuItems = [
    { label: 'Dashboard', path: '/dashboard', icon: <Analytics sx={{ mr: 1 }} /> },
    { label: 'Add Transaction', path: '/add-transaction', icon: <Add sx={{ mr: 1 }} /> },
    { label: 'Stocks', path: '/stocks', icon: <TrendingUp sx={{ mr: 1 }} /> },
    { label: 'What If Planner', path: '/what-if', icon: <AccountBalanceWallet sx={{ mr: 1 }} /> },
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <Box sx={{ flexGrow: 1, minHeight: '100vh', bgcolor: 'background.default' }}>
      <CssBaseline />
      
      {/* Sticky Navbar */}
      <HideOnScroll>
        <AppBar 
          position="sticky" 
          sx={{ 
            bgcolor: 'white',
            color: 'text.primary',
            boxShadow: '0 2px 20px rgba(0,0,0,0.1)',
            borderBottom: '1px solid',
            borderColor: 'divider'
          }}
        >
          <Toolbar sx={{ minHeight: '70px !important' }}>
            {/* Logo */}
            <Box 
              sx={{ 
                display: 'flex', 
                alignItems: 'center', 
                mr: 4,
                cursor: 'pointer'
              }}
              onClick={() => navigate('/dashboard')}
            >
              <AccountBalanceWallet 
                sx={{ 
                  fontSize: 32, 
                  color: 'primary.main',
                  mr: 1 
                }} 
              />
              <Typography 
                variant="h5" 
                sx={{ 
                  fontWeight: 'bold',
                  background: 'linear-gradient(45deg, #1976d2, #00bcd4)',
                  backgroundClip: 'text',
                  WebkitBackgroundClip: 'text',
                  color: 'transparent',
                }}
              >
                WealthPilot AI
              </Typography>
            </Box>

            {/* Navigation Menu - Only show when logged in */}
            {currentUser && (
              <Box sx={{ display: 'flex', flexGrow: 1, gap: 1 }}>
                {menuItems.map((item) => (
                  <Button
                    key={item.path}
                    startIcon={item.icon}
                    onClick={() => navigate(item.path)}
                    variant={location.pathname === item.path ? "contained" : "text"}
                    sx={{
                      borderRadius: 3,
                      px: 3,
                      textTransform: 'none',
                      fontWeight: location.pathname === item.path ? 'bold' : 'normal',
                      boxShadow: location.pathname === item.path ? 2 : 0,
                    }}
                  >
                    {item.label}
                  </Button>
                ))}
              </Box>
            )}

            {/* User Actions */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              {currentUser ? (
                <>
                  <Typography 
                    variant="body1" 
                    sx={{ 
                      fontWeight: 'medium',
                      display: { xs: 'none', sm: 'block' }
                    }}
                  >
                    Welcome, {currentUser.username}!
                  </Typography>
                  <Button
                    variant="outlined"
                    onClick={handleLogout}
                    sx={{
                      borderRadius: 3,
                      px: 3,
                      textTransform: 'none',
                      fontWeight: 'bold',
                    }}
                  >
                    Logout
                  </Button>
                </>
              ) : (
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button
                    variant="outlined"
                    onClick={() => navigate('/login')}
                    sx={{
                      borderRadius: 3,
                      px: 3,
                      textTransform: 'none',
                      fontWeight: 'bold',
                    }}
                  >
                    Sign In
                  </Button>
                  <Button
                    variant="contained"
                    onClick={() => navigate('/register')}
                    sx={{
                      borderRadius: 3,
                      px: 3,
                      textTransform: 'none',
                      fontWeight: 'bold',
                      boxShadow: 2,
                    }}
                  >
                    Get Started
                  </Button>
                </Box>
              )}
            </Box>
          </Toolbar>
        </AppBar>
      </HideOnScroll>

      {/* Main Content */}
      <Box component="main" sx={{ flexGrow: 1 }}>
        {children}
      </Box>
    </Box>
  );
};

export default Layout;