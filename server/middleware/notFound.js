export const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.originalUrl}`,
    error: {
      code: 'ROUTE_NOT_FOUND',
      path: req.originalUrl,
    },
  });
};

export default notFoundHandler;
