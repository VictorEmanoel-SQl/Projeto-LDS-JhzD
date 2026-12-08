// web/backend/utils/asyncHandler.js
// Encaminha rejeições de handlers async para o middleware de erro do Express 4
// (sem isso, uma Promise rejeitada "morre" e o cliente fica esperando).

module.exports = function asyncHandler(fn) {
  return function handler(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
