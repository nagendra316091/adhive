const Category = require('../models/Category');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

exports.list = asyncHandler(async (_req, res) => {
  const items = await Category.find().sort({ order: 1, name: 1 });
  res.json({ items });
});

exports.create = asyncHandler(async (req, res) => {
  const { name, icon, description, parent, order } = req.body;
  if (!name) throw new ApiError(400, 'Name required');
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const cat = await Category.create({ name, slug, icon, description, parent, order });
  res.status(201).json({ category: cat });
});

exports.remove = asyncHandler(async (req, res) => {
  const c = await Category.findByIdAndDelete(req.params.id);
  if (!c) throw new ApiError(404, 'Category not found');
  res.json({ message: 'Deleted' });
});
