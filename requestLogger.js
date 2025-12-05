const requestLogger = (req, res, next) => {
  console.log(`${req.method} ${req.path} - Request ID: ${req.requestId}`);
  next();
};

export default requestLogger;