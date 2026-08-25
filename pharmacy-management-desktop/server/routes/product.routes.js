/**
 * @module Routes/ProductRoutes
 * @version 1.0.0
 * 
 * @description
 * This file follows REST API standards and includes comprehensive documentation for each route.
 * Routes are organized by HTTP method and functionality for better maintainability.
 */

const express = require("express");
const router = express.Router();

/**
 * Controller methods for Product routes
 */
const {
  createProduct,
  editProduct,
  deleteProduct,
  getProductById,
  getProducts,
  getCSVProducts,        // Add this import
  importCSVProducts,     // Add this import
  getProductsByCategoryId,
  getProductsByDistributorId,
  getProductsByNameKey
} = require("../controllers/product.controller");

//
// Route Definitions
//

/**
 * @route GET /products
 * @description Get all products with pagination, sorting, and filtering
 * @query {number} page - Page number (0-indexed)
 * @query {number} rows - Items per page
 * @query {string} sortField - Field to sort by
 * @query {string} sortOrder - Sort direction (1=asc, -1=desc)
 * @query {string} filter - Global search filter
 * @access Private
 */
router.get("/products", getProducts);

/**
 * @route GET /products/csv
 * @description Get products for CSV export with optional row limiting
 * @query {string|number} rows - Number of products to return ("all" for all products, or a positive integer)
 * @access Private
 */
router.get("/products/csv", getCSVProducts);

/**
 * @route GET /products/keys
 * @description Get keys of all products. Keys are name of products sanitized, trimmed and converted to lowercase.
 * @access Private
 */
router.get("/products/keys/", getProductsByNameKey);

/**
 * @route GET /product/:id
 * @description Get a single product by its ID
 * @param {string} id - The unique identifier of the product
 * @access Private
 */
router.get("/product/:id", getProductById);

/**
 * @route GET /product/category/:id
 * @description Get products filtered by category ID
 * @param {string} id - The unique identifier of the category
 * @access Private
 */
router.get("/product/category/:id", getProductsByCategoryId);

/**
 * @route GET /product/distributor/:id
 * @description Get products filtered by distributor ID
 * @param {string} id - The unique identifier of the distributor
 * @access Private
 */
router.get("/product/distributor/:id", getProductsByDistributorId);

/**
 * @route POST /products
 * @description Create a new product
 * @body {Object} product - Product data
 * @body {string} product.name - Product name (required)
 * @body {string} product.category_id - Category ID (required)
 * @body {string} product.formula - Product formula
 * @body {string} product.company - Manufacturing company
 * @body {string} product.packing - Package information
 * @body {string} product.doses - Dosage information
 * @body {string} product.shelfNumber - Storage location
 * @body {string} product.uses - Product uses
 * @body {string} product.sideEffects - Side effects information
 * @access Private
 */
router.post("/products", createProduct);

/**
 * @route POST /products/import
 * @description Bulk import products from CSV data
 * @body {Object} data - Import data
 * @body {Array} data.products - Array of product objects with CSV headers
 * @body {string} data.products[].Product Name - Product name (required)
 * @body {string} data.products[].Category - Category name (must exist)
 * @body {string} data.products[].Formula - Product formula
 * @body {string} data.products[].Company - Manufacturing company
 * @body {string} data.products[].Packing - Package information
 * @body {string} data.products[].Doses - Dosage information
 * @body {string} data.products[].Shelf Number - Storage location
 * @access Private
 */
router.post("/products/import", importCSVProducts);

/**
 * @route PUT /product/:id
 * @description Update an existing product by its ID
 * @param {string} id - The unique identifier of the product
 * @body {Object} product - Updated product data (same structure as POST /products)
 * @access Private
 */
router.put("/product/:id", editProduct);

/**
 * @route DELETE /product/:id
 * @description Delete a product by its ID
 * @param {string} id - The unique identifier of the product
 * @access Private
 */
router.delete("/product/:id", deleteProduct);

//
// Export Router
//
module.exports = router;