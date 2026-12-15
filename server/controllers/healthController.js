export const getHealthStatus = (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'API is running',
    data: {
      application: 'Online Learning & Course Recommendation Platform',
      status: 'operational',
      timestamp: new Date().toISOString(),
    },
  });
};

export default getHealthStatus;
