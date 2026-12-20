// Kiểm tra dữ liệu đầu vào bằng Joi trước khi vào controller
const AppError = require('../utils/AppError');
function validate(schema, nguon = 'body') {
  return (req, res, next) => {
    const { value, error } = schema.validate(req[nguon], { abortEarly: false, stripUnknown: true, convert: true });
    if (error) {
      const details = error.details.map((d) => ({ field: d.path.join('.'), message: d.message }));
      throw AppError.badRequest(details[0].message, 'DU_LIEU_KHONG_HOP_LE', details);
    }
    if (nguon === 'query') req.q = value; else req[nguon] = value;
    next();
  };
}
module.exports = validate;
