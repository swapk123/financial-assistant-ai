import React, { createContext, useState, useContext, useEffect } from "react";
import axios from "axios";

// Create axios instance with direct backend URL
const API_BASE_URL = "http://localhost:5000";
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
  timeout: 10000, // 10 seconds timeout
});

const AuthContext = createContext();

export const useAuth = () => {
  return useContext(AuthContext);
};

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState(localStorage.getItem("token"));
  const [backendOnline, setBackendOnline] = useState(false);

  // Add axios response interceptor for better error handling
  useEffect(() => {
    const responseInterceptor = api.interceptors.response.use(
      (response) => response,
      async (error) => {
        if (error.code === 'ERR_NETWORK') {
          setBackendOnline(false);
          console.error('Network error - backend might be down');
        }
        return Promise.reject(error);
      }
    );

    return () => {
      api.interceptors.response.eject(responseInterceptor);
    };
  }, []);

  // Set up axios interceptor for auth
  useEffect(() => {
    const initializeAuth = async () => {
      const storedToken = localStorage.getItem("token");
      
      // First check if backend is reachable
      const isOnline = await checkBackendHealth();
      setBackendOnline(isOnline);

      if (storedToken && isOnline) {
        setToken(storedToken);
        api.defaults.headers.common["Authorization"] = `Bearer ${storedToken}`;
        await verifyToken(storedToken);
      } else {
        setLoading(false);
      }
    };

    initializeAuth();
  }, []);

  const checkBackendHealth = async () => {
    try {
      await api.get("/api/auth/health", { timeout: 5000 });
      return true;
    } catch (error) {
      console.error("Backend health check failed:", error);
      return false;
    }
  };

  const verifyToken = async (token) => {
    try {
      api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
      const response = await api.get("/api/auth/profile");
      setCurrentUser(response.data.user);
      setBackendOnline(true);
    } catch (error) {
      console.log("Token verification error:", error);
      
      // Only logout for auth errors, not network errors
      if (error.response?.status === 401) {
        logout();
      }
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password) => {
    try {
      console.log("Attempting login to:", `${API_BASE_URL}/api/auth/login`);
      const response = await api.post("/api/auth/login", {
        email,
        password,
      });

      const { access_token, user } = response.data;
      setToken(access_token);
      setCurrentUser(user);
      setBackendOnline(true);
      localStorage.setItem("token", access_token);
      api.defaults.headers.common["Authorization"] = `Bearer ${access_token}`;

      return { success: true };
    } catch (error) {
      console.error("Login error:", error);
      
      // Better error handling for network issues
      if (error.code === 'ERR_NETWORK') {
        setBackendOnline(false);
        return {
          success: false,
          error: "Cannot connect to server. Please make sure the backend is running on http://localhost:5000"
        };
      }
      
      return {
        success: false,
        error: error.response?.data?.error || "Login failed",
      };
    }
  };

  const register = async (username, email, password) => {
    try {
      console.log(
        "Attempting registration to:",
        `${API_BASE_URL}/api/auth/register`
      );
      const response = await api.post("/api/auth/register", {
        username,
        email,
        password,
      });

      const { access_token, user } = response.data;
      setToken(access_token);
      setCurrentUser(user);
      setBackendOnline(true);
      localStorage.setItem("token", access_token);
      api.defaults.headers.common["Authorization"] = `Bearer ${access_token}`;

      return { success: true };
    } catch (error) {
      console.error("Registration error:", error);
      
      if (error.code === 'ERR_NETWORK') {
        setBackendOnline(false);
        return {
          success: false,
          error: "Cannot connect to server. Please make sure the backend is running on http://localhost:5000"
        };
      }
      
      return {
        success: false,
        error: error.response?.data?.error || "Registration failed",
      };
    }
  };

  const logout = () => {
    setToken(null);
    setCurrentUser(null);
    localStorage.removeItem("token");
    delete api.defaults.headers.common["Authorization"];
  };

  // Test backend connection
  const testBackendConnection = async () => {
    const isOnline = await checkBackendHealth();
    setBackendOnline(isOnline);
    return isOnline;
  };

  // Transactions API functions
  const getTransactions = async (params = {}) => {
    try {
      const response = await api.get("/api/transactions", { params });
      return { success: true, data: response.data };
    } catch (error) {
      console.error("Get transactions error:", error);
      if (error.code === 'ERR_NETWORK') setBackendOnline(false);
      
      return {
        success: false,
        error: error.response?.data?.error || "Failed to fetch transactions",
      };
    }
  };

  const addTransaction = async (transactionData) => {
    try {
      const response = await api.post("/api/transactions", transactionData);
      return { success: true, data: response.data };
    } catch (error) {
      console.error("Add transaction error:", error);
      if (error.code === 'ERR_NETWORK') setBackendOnline(false);
      
      return {
        success: false,
        error: error.response?.data?.error || "Failed to add transaction",
      };
    }
  };

  const deleteTransaction = async (transactionId) => {
    try {
      await api.delete(`/api/transactions/${transactionId}`);
      return { success: true };
    } catch (error) {
      console.error("Delete transaction error:", error);
      if (error.code === 'ERR_NETWORK') setBackendOnline(false);
      
      return {
        success: false,
        error: error.response?.data?.error || "Failed to delete transaction",
      };
    }
  };

  const getSummary = async () => {
    try {
      const response = await api.get("/api/transactions/summary");
      return { success: true, data: response.data };
    } catch (error) {
      console.error("Get summary error:", error);
      if (error.code === 'ERR_NETWORK') setBackendOnline(false);
      
      return {
        success: false,
        error: error.response?.data?.error || "Failed to fetch summary",
      };
    }
  };

  const getCategoriesSummary = async () => {
    try {
      const response = await api.get("/api/transactions/categories");
      return { success: true, data: response.data };
    } catch (error) {
      console.error("Get categories error:", error);
      if (error.code === 'ERR_NETWORK') setBackendOnline(false);
      
      return {
        success: false,
        error: error.response?.data?.error || "Failed to fetch categories",
      };
    }
  };

  // E-Bank PDF Endpoints
  const uploadEpassbook = async (file) => {
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await api.post("/api/transactions/upload-epassbook", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      return { success: true, data: response.data };
    } catch (error) {
      console.error("Upload e-passbook error:", error);
      if (error.code === 'ERR_NETWORK') setBackendOnline(false);
      
      return {
        success: false,
        error: error.response?.data?.error || "Failed to upload PDF",
      };
    }
  };

  const analyzePDF = async (file) => {
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await api.post("/api/transactions/analyze-pdf", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      return { success: true, data: response.data };
    } catch (error) {
      console.error("Analyze PDF error:", error);
      if (error.code === 'ERR_NETWORK') setBackendOnline(false);
      
      return {
        success: false,
        error: error.response?.data?.error || "Failed to analyze PDF",
      };
    }
  };

  const getImportHistory = async (params = {}) => {
    try {
      const response = await api.get("/api/transactions/import-history", { params });
      return { success: true, data: response.data };
    } catch (error) {
      console.error("Get import history error:", error);
      if (error.code === 'ERR_NETWORK') setBackendOnline(false);
      
      return {
        success: false,
        error: error.response?.data?.error || "Failed to fetch import history",
      };
    }
  };

  // Stock API functions
  const getStockPortfolio = async () => {
    try {
      const response = await api.get("/api/stocks/portfolio");
      return { success: true, data: response.data };
    } catch (error) {
      console.error("Get portfolio error:", error);
      if (error.code === 'ERR_NETWORK') setBackendOnline(false);
      
      return {
        success: false,
        error: error.response?.data?.error || "Failed to fetch portfolio",
      };
    }
  };

  const addStock = async (stockData) => {
    try {
      const response = await api.post("/api/stocks/add", stockData);
      return { success: true, data: response.data };
    } catch (error) {
      console.error("Add stock error:", error);
      if (error.code === 'ERR_NETWORK') setBackendOnline(false);
      
      return {
        success: false,
        error: error.response?.data?.error || "Failed to add stock",
      };
    }
  };

  const deleteStock = async (stockId) => {
    try {
      await api.delete(`/api/stocks/${stockId}`);
      return { success: true };
    } catch (error) {
      console.error("Delete stock error:", error);
      if (error.code === 'ERR_NETWORK') setBackendOnline(false);
      
      return {
        success: false,
        error: error.response?.data?.error || "Failed to delete stock",
      };
    }
  };

  const searchStock = async (symbol) => {
    try {
      const response = await api.get(`/api/stocks/search/${symbol}`);
      return { success: true, data: response.data };
    } catch (error) {
      console.error("Search stock error:", error);
      if (error.code === 'ERR_NETWORK') setBackendOnline(false);
      
      return {
        success: false,
        error: error.response?.data?.error || "Failed to search stock",
      };
    }
  };

  const getTrendingStocks = async () => {
    try {
      const response = await api.get("/api/stocks/market/trending");
      return { success: true, data: response.data };
    } catch (error) {
      console.error("Get trending stocks error:", error);
      if (error.code === 'ERR_NETWORK') setBackendOnline(false);
      
      return {
        success: false,
        error: error.response?.data?.error || "Failed to fetch trending stocks",
      };
    }
  };

  // Goals API functions
  const getGoals = async () => {
    try {
      const response = await api.get("/api/goals");
      return { success: true, data: response.data };
    } catch (error) {
      console.error("Get goals error:", error);
      if (error.code === 'ERR_NETWORK') setBackendOnline(false);
      
      return {
        success: false,
        error: error.response?.data?.error || "Failed to fetch goals",
      };
    }
  };

  const addGoal = async (goalData) => {
    try {
      const response = await api.post("/api/goals", goalData);
      return { success: true, data: response.data };
    } catch (error) {
      console.error("Add goal error:", error);
      if (error.code === 'ERR_NETWORK') setBackendOnline(false);
      
      return {
        success: false,
        error: error.response?.data?.error || "Failed to add goal",
      };
    }
  };

  const updateGoal = async (goalId, goalData) => {
    try {
      const response = await api.put(`/api/goals/${goalId}`, goalData);
      return { success: true, data: response.data };
    } catch (error) {
      console.error("Update goal error:", error);
      if (error.code === 'ERR_NETWORK') setBackendOnline(false);
      
      return {
        success: false,
        error: error.response?.data?.error || "Failed to update goal",
      };
    }
  };

  const deleteGoal = async (goalId) => {
    try {
      await api.delete(`/api/goals/${goalId}`);
      return { success: true };
    } catch (error) {
      console.error("Delete goal error:", error);
      if (error.code === 'ERR_NETWORK') setBackendOnline(false);
      
      return {
        success: false,
        error: error.response?.data?.error || "Failed to delete goal",
      };
    }
  };

  // AI Recommendations
  const getAIRecommendations = async () => {
    try {
      const response = await api.get("/api/ai/recommendations");
      return { success: true, data: response.data };
    } catch (error) {
      console.error("Get AI recommendations error:", error);
      if (error.code === 'ERR_NETWORK') setBackendOnline(false);
      
      return {
        success: false,
        error: error.response?.data?.error || "Failed to fetch AI recommendations",
      };
    }
  };

  const getWhatIfAnalysis = async (scenarioData) => {
    try {
      const response = await api.post("/api/ai/what-if", scenarioData);
      return { success: true, data: response.data };
    } catch (error) {
      console.error("What-if analysis error:", error);
      if (error.code === 'ERR_NETWORK') setBackendOnline(false);
      
      return {
        success: false,
        error: error.response?.data?.error || "Failed to analyze scenario",
      };
    }
  };

  const value = {
    // Auth
    currentUser,
    login,
    register,
    logout,
    token,
    loading,
    
    // Backend status
    backendOnline,
    testBackendConnection,
    checkBackendHealth,
    
    // Transactions
    getTransactions,
    addTransaction,
    deleteTransaction,
    getSummary,
    getCategoriesSummary,
    
    // E-Bank PDF Features
    uploadEpassbook,
    analyzePDF,
    getImportHistory,
    
    // Stocks
    getStockPortfolio,
    addStock,
    deleteStock,
    searchStock,
    getTrendingStocks,
    
    // Goals
    getGoals,
    addGoal,
    updateGoal,
    deleteGoal,
    
    // AI Features
    getAIRecommendations,
    getWhatIfAnalysis,
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

// Custom hook for transactions
export const useTransactions = () => {
  const auth = useAuth();
  
  return {
    getTransactions: auth.getTransactions,
    addTransaction: auth.addTransaction,
    deleteTransaction: auth.deleteTransaction,
    getSummary: auth.getSummary,
    getCategoriesSummary: auth.getCategoriesSummary,
  };
};

// Custom hook for PDF operations
export const usePDFOperations = () => {
  const auth = useAuth();
  
  return {
    uploadEpassbook: auth.uploadEpassbook,
    analyzePDF: auth.analyzePDF,
    getImportHistory: auth.getImportHistory,
  };
};

// Custom hook for stocks
export const useStocks = () => {
  const auth = useAuth();
  
  return {
    getStockPortfolio: auth.getStockPortfolio,
    addStock: auth.addStock,
    deleteStock: auth.deleteStock,
    searchStock: auth.searchStock,
    getTrendingStocks: auth.getTrendingStocks,
  };
};

// Custom hook for goals
export const useGoals = () => {
  const auth = useAuth();
  
  return {
    getGoals: auth.getGoals,
    addGoal: auth.addGoal,
    updateGoal: auth.updateGoal,
    deleteGoal: auth.deleteGoal,
  };
};

// Custom hook for AI features
export const useAI = () => {
  const auth = useAuth();
  
  return {
    getAIRecommendations: auth.getAIRecommendations,
    getWhatIfAnalysis: auth.getWhatIfAnalysis,
  };
};

// Custom hook for backend status
export const useBackendStatus = () => {
  const auth = useAuth();
  
  return {
    backendOnline: auth.backendOnline,
    testBackendConnection: auth.testBackendConnection,
    checkBackendHealth: auth.checkBackendHealth,
  };
};

export { api };