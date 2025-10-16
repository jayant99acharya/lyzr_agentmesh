import React, { useState, useEffect } from 'react';
import {
  Grid,
  Card,
  CardContent,
  Typography,
  Box,
  Chip,
  LinearProgress,
  IconButton,
  Tooltip,
  Paper,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Divider,
} from '@mui/material';
import {
  TrendingUp,
  Group,
  Psychology,
  NetworkCheck,
  Refresh,
  Info,
  Security,
  Speed,
  Analytics,
} from '@mui/icons-material';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  Legend,
} from 'recharts';

// Mock data - in a real app, this would come from API calls
const mockDashboardData = {
  overview: {
    totalAgents: 24,
    activeAgents: 18,
    totalKnowledge: 1247,
    totalRelationships: 3891,
    averageConfidence: 0.847,
  },
  activity: {
    newAgentsLast24h: 3,
    newKnowledgeLast24h: 47,
    activeAgentsLast24h: 16,
  },
  frameworks: {
    lyzr: 8,
    langchain: 6,
    crewai: 5,
    openai: 5,
  },
  recentActivity: [
    { time: '2h ago', agent: 'Sales-Agent-1', action: 'Added customer insight', type: 'knowledge' },
    { time: '3h ago', agent: 'Analytics-Agent', action: 'Generated trend report', type: 'analysis' },
    { time: '4h ago', agent: 'Support-Agent-2', action: 'Resolved query pattern', type: 'knowledge' },
    { time: '5h ago', agent: 'Marketing-Agent', action: 'Campaign optimization', type: 'recommendation' },
  ],
  confidenceTrend: [
    { time: '00:00', confidence: 0.82 },
    { time: '04:00', confidence: 0.84 },
    { time: '08:00', confidence: 0.86 },
    { time: '12:00', confidence: 0.85 },
    { time: '16:00', confidence: 0.87 },
    { time: '20:00', confidence: 0.85 },
  ],
  knowledgeTypes: [
    { name: 'Customer Insights', value: 35, color: '#8884d8' },
    { name: 'Market Analysis', value: 25, color: '#82ca9d' },
    { name: 'Product Data', value: 20, color: '#ffc658' },
    { name: 'Support Patterns', value: 15, color: '#ff7300' },
    { name: 'Other', value: 5, color: '#00ff88' },
  ],
};

const Dashboard: React.FC = () => {
  const [data, setData] = useState(mockDashboardData);
  const [loading, setLoading] = useState(false);

  const handleRefresh = async () => {
    setLoading(true);
    // Simulate API call
    setTimeout(() => {
      setLoading(false);
    }, 1000);
  };

  const StatCard: React.FC<{
    title: string;
    value: string | number;
    subtitle?: string;
    icon: React.ReactNode;
    color: string;
    trend?: number;
  }> = ({ title, value, subtitle, icon, color, trend }) => (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Box display="flex" alignItems="center" justifyContent="space-between">
          <Box>
            <Typography color="textSecondary" gutterBottom variant="body2">
              {title}
            </Typography>
            <Typography variant="h4" component="div" sx={{ color }}>
              {value}
            </Typography>
            {subtitle && (
              <Typography variant="body2" color="textSecondary">
                {subtitle}
              </Typography>
            )}
            {trend !== undefined && (
              <Box display="flex" alignItems="center" mt={1}>
                <TrendingUp 
                  sx={{ 
                    fontSize: 16, 
                    color: trend > 0 ? 'success.main' : 'error.main',
                    mr: 0.5 
                  }} 
                />
                <Typography 
                  variant="caption" 
                  sx={{ color: trend > 0 ? 'success.main' : 'error.main' }}
                >
                  {trend > 0 ? '+' : ''}{trend}% from yesterday
                </Typography>
              </Box>
            )}
          </Box>
          <Box sx={{ color, opacity: 0.7 }}>
            {icon}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );

  return (
    <Box>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Box>
          <Typography variant="h4" component="h1" gutterBottom>
            AgentMesh Dashboard
          </Typography>
          <Typography variant="body1" color="textSecondary">
            Neural Fabric for Multi-Agent Intelligence
          </Typography>
        </Box>
        <Tooltip title="Refresh Data">
          <IconButton onClick={handleRefresh} disabled={loading}>
            <Refresh />
          </IconButton>
        </Tooltip>
      </Box>

      {loading && <LinearProgress sx={{ mb: 2 }} />}

      {/* Overview Stats */}
      <Grid container spacing={3} mb={3}>
        <Grid item xs={12} sm={6} md={2.4}>
          <StatCard
            title="Total Agents"
            value={data.overview.totalAgents}
            subtitle={`${data.overview.activeAgents} active`}
            icon={<Group sx={{ fontSize: 40 }} />}
            color="#1976d2"
            trend={12}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={2.4}>
          <StatCard
            title="Knowledge Nodes"
            value={data.overview.totalKnowledge.toLocaleString()}
            subtitle={`+${data.activity.newKnowledgeLast24h} today`}
            icon={<Psychology sx={{ fontSize: 40 }} />}
            color="#2e7d32"
            trend={8}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={2.4}>
          <StatCard
            title="Relationships"
            value={data.overview.totalRelationships.toLocaleString()}
            subtitle="Knowledge connections"
            icon={<NetworkCheck sx={{ fontSize: 40 }} />}
            color="#ed6c02"
            trend={15}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={2.4}>
          <StatCard
            title="Avg Confidence"
            value={`${(data.overview.averageConfidence * 100).toFixed(1)}%`}
            subtitle="Knowledge quality"
            icon={<Speed sx={{ fontSize: 40 }} />}
            color="#9c27b0"
            trend={3}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={2.4}>
          <StatCard
            title="Active Today"
            value={data.activity.activeAgentsLast24h}
            subtitle="Agents contributing"
            icon={<Analytics sx={{ fontSize: 40 }} />}
            color="#d32f2f"
            trend={-2}
          />
        </Grid>
      </Grid>

      {/* Charts and Activity */}
      <Grid container spacing={3}>
        {/* Confidence Trend */}
        <Grid item xs={12} md={8}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Knowledge Confidence Trend
              </Typography>
              <Box height={300}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.confidenceTrend}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="time" />
                    <YAxis domain={[0.8, 0.9]} />
                    <RechartsTooltip />
                    <Line 
                      type="monotone" 
                      dataKey="confidence" 
                      stroke="#1976d2" 
                      strokeWidth={3}
                      dot={{ fill: '#1976d2', strokeWidth: 2, r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Framework Distribution */}
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Framework Distribution
              </Typography>
              <Box height={300}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={Object.entries(data.frameworks).map(([name, value]) => ({
                        name: name.charAt(0).toUpperCase() + name.slice(1),
                        value,
                      }))}
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    >
                      {Object.entries(data.frameworks).map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={['#1976d2', '#2e7d32', '#ed6c02', '#9c27b0'][index]} />
                      ))}
                    </Pie>
                    <RechartsTooltip />
                  </PieChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Knowledge Types */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Knowledge Distribution
              </Typography>
              <Box height={300}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.knowledgeTypes}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <RechartsTooltip />
                    <Bar dataKey="value" fill="#1976d2" />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Recent Activity */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Recent Activity
              </Typography>
              <List>
                {data.recentActivity.map((activity, index) => (
                  <React.Fragment key={index}>
                    <ListItem>
                      <ListItemIcon>
                        <Chip 
                          size="small" 
                          label={activity.type}
                          color={
                            activity.type === 'knowledge' ? 'primary' :
                            activity.type === 'analysis' ? 'secondary' : 'default'
                          }
                        />
                      </ListItemIcon>
                      <ListItemText
                        primary={activity.action}
                        secondary={`${activity.agent} • ${activity.time}`}
                      />
                    </ListItem>
                    {index < data.recentActivity.length - 1 && <Divider />}
                  </React.Fragment>
                ))}
              </List>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* System Status */}
      <Grid container spacing={3} mt={2}>
        <Grid item xs={12}>
          <Paper sx={{ p: 2 }}>
            <Box display="flex" alignItems="center" mb={2}>
              <Security sx={{ mr: 1, color: 'success.main' }} />
              <Typography variant="h6">
                System Status
              </Typography>
            </Box>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={3}>
                <Box>
                  <Typography variant="body2" color="textSecondary">
                    API Health
                  </Typography>
                  <Chip label="Operational" color="success" size="small" />
                </Box>
              </Grid>
              <Grid item xs={12} sm={3}>
                <Box>
                  <Typography variant="body2" color="textSecondary">
                    Database
                  </Typography>
                  <Chip label="Connected" color="success" size="small" />
                </Box>
              </Grid>
              <Grid item xs={12} sm={3}>
                <Box>
                  <Typography variant="body2" color="textSecondary">
                    Cache
                  </Typography>
                  <Chip label="Active" color="success" size="small" />
                </Box>
              </Grid>
              <Grid item xs={12} sm={3}>
                <Box>
                  <Typography variant="body2" color="textSecondary">
                    WebSocket
                  </Typography>
                  <Chip label="Connected" color="success" size="small" />
                </Box>
              </Grid>
            </Grid>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};

export default Dashboard;