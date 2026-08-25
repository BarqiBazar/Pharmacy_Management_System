require('dotenv').config();
const COUCH_DB_URI = process.env.COUCH_DB_URI;
const nano = require('nano')(COUCH_DB_URI);
// List of databases to create
const databases = [
    'staff',
    'admin',
    'appointments',
    'categories',
    'products',
    'stock',
    'stockHistory',
    'distributors',
    'patients',
    'patients_id',
    'transactions',
    'transactions_ref',
    'settings',
    'expenses',
    'expensecategories',
    'procedures',
    'disease',
    'refund',
    'refundRef',
    'doctor',
];

// Function to create databases
async function createDatabases() {
    try {
        const existingDbs = await nano.db.list();
        for (const db of databases) {
            if (!existingDbs.includes(db)) {
                await nano.db.create(db);
                console.log(`Database '${db}' created.`);
            } else {
                console.log(`Database '${db}' already exists.`);
            }
        }
        console.log('All databases are set up.');
    } catch (error) {
        console.error('Error creating databases:', error.message);
    }
}

// Run the function
createDatabases();