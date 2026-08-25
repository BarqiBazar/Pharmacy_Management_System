import React from "react";
import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import { useStock } from "../../../stock/hooks/useStock";
// Assuming useApiCache is available and works similarly to the second snippet's usage
import { useApiCache } from '../Performancehooks/useApiCache';

export const useMedicines = (showGlobalToast) => {
  const [selectedMedicines, setSelectedMedicines] = useState([]);
  const [stockFilters, setStockFilters] = useState({});
  const [rowOptions, setRowOptions] = useState({});
  const [loadingStates, setLoadingStates] = useState({});
  const { searchMedicine } = useStock();
  const searchTimeoutRef = useRef({});
  const searchCacheRef = useRef(new Map()); // Cache for specific searches
  const isInitializedRef = useRef({});

  // Use useApiCache for a global, base set of medicines (similar to the second snippet)
  const {
    data: globalMedicinesResponse,
    loading: globalBaseOptionsLoading,
  } = useApiCache(
    'baseMedicines',
    () => searchMedicine('', 0, 100), // Fetch a broader list for initial options
    []
  );
  // Helper: normalize server objects and sort alphabetically by name
  const normalizeAndSort = useCallback((medicines = []) => {
    const normalized = medicines
      .map(m => {
        const name = (m?.name || m?.product?.name || m?.product_name || "").toString();
        return {
          ...m,
          name,
          label: m?.label || name,           // ensure Dropdown optionLabel exists
          product_name: m?.product_name || m?.name || m?.product?.name || "",
          // Ensure other relevant fields are consistently present
          stock_id: m?.stock_id || m?._id || m?.id,
          product_id: m?.product_id || m?.product?._id || m?._id || m?.id,
          totalStock: m?.totalStock || m?.currentStock || 0,
          packing: m?.packing || 0,
          totalPacking: m?.totalPacking || 0,
          batchNumber: m?.batchNumber,
          formula: m?.formula || m?.product?.formula,
          stockWarning: m?.stockWarning || 0,
          doses: m?.doses,
        };
      })
      .filter(m => m && m.name && (m.stock_id || m.product_id)); // Filter out invalid entries

    // case-insensitive alphabetical sort
    normalized.sort((a, b) => {
      const A = (a.name || "").toLowerCase();
      const B = (b.name || "").toLowerCase();
      if (A < B) return -1;
      if (A > B) return 1;
      return 0;
    });

    return normalized;
  }, []);
  // Normalize and sort a base list of options for initial display/fallback
  const baseOptions = useMemo(() => {
    if (globalBaseOptionsLoading || !globalMedicinesResponse) return [];

    let medicines = Array.isArray(globalMedicinesResponse)
      ? globalMedicinesResponse
      : (globalMedicinesResponse.medicines || globalMedicinesResponse.items || globalMedicinesResponse.data || []);

    // require some stock for base options too
    medicines = medicines.filter(med => med && ((med.totalStock || 0) > 0 || (med.currentStock || 0) > 0));

    return normalizeAndSort(medicines);
  }, [globalMedicinesResponse, globalBaseOptionsLoading]);



  // Helper: compare options by stock_id to avoid unnecessary array replacement
  const areOptionsEqual = (a = [], b = []) => {
    if (a === b) return true;
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      const ai = a[i]?.stock_id ?? a[i]?._id ?? a[i]?.id;
      const bi = b[i]?.stock_id ?? b[i]?._id ?? b[i]?.id;
      if (String(ai) !== String(bi)) return false;
    }
    return true;
  };

  // Helper: build a disabled "no results" placeholder option
  const makeNoResultsPlaceholder = (searchTerm) => ({
    stock_id: '__no_results__',
    label: `No medicines found for "${searchTerm}" — keep typing`,
    name: `No results`,
    disabled: true,
  });

  // Get currently selected stock IDs (not product IDs) to exclude from search
  const selectedStockIds = useMemo(() => {
    return selectedMedicines
      .map(med => med?.stock_id)
      .filter(Boolean);
  }, [selectedMedicines]);

  // Enhanced search with better error handling + normalization + caching + sorting
  const searchMedicines = useCallback(async (searchTerm = '', rowIndex = -1) => {
    const excludeIds = selectedStockIds.filter((id, idx) => idx !== rowIndex);
    const cacheKey = `${searchTerm}-${excludeIds.join(',')}`;

    // cache (30s TTL)
    const cached = searchCacheRef.current.get(cacheKey);
    if (cached && (Date.now() - cached.timestamp < 30000)) {
      return cached.data;
    }

    try {
      setLoadingStates(prev => ({ ...prev, [rowIndex]: true }));

      const result = await searchMedicine(searchTerm, 0, 10, excludeIds);

      let medicines = [];
      if (Array.isArray(result)) medicines = result;
      else if (result && typeof result === 'object') medicines = result.medicines || result.items || result.data || [];

      // require some stock
      medicines = medicines.filter(med => med && ((med.totalStock || 0) > 0 || (med.currentStock || 0) > 0));

      // normalize and sort
      medicines = normalizeAndSort(medicines);

      // cache
      searchCacheRef.current.set(cacheKey, { data: medicines, timestamp: Date.now() });
      if (searchCacheRef.current.size > 40) { // Limit cache size
        const oldestKey = searchCacheRef.current.keys().next().value;
        searchCacheRef.current.delete(oldestKey);
      }

      return medicines;
    } catch (error) {
      console.error('Medicine search failed:', error);
      showGlobalToast?.({
        severity: 'error',
        summary: 'Search Error',
        detail: 'Failed to search medicines. Please try again.',
        life: 3000
      });
      return [];
    } finally {
      setLoadingStates(prev => {
        const newState = { ...prev };
        delete newState[rowIndex];
        return newState;
      });
    }
  }, [selectedStockIds, searchMedicine, showGlobalToast, normalizeAndSort]);

  // Load initial options for a row - LOADS 10-15 PRODUCTS INITIALLY
  const loadInitialOptions = useCallback(async (index) => {
    if (isInitializedRef.current[index]) return;

    const INITIAL_COUNT = 15;
    try {
      setLoadingStates(prev => ({ ...prev, [index]: true }));

      // Start with base options and filter out already selected items
      let medicines = baseOptions.filter(opt => !selectedStockIds.includes(opt.stock_id));

      // If initial base options are insufficient, try searching with empty string
      if (!medicines || medicines.length < INITIAL_COUNT) {
        const initialSearchResult = await searchMedicines('', index);
        medicines = normalizeAndSort([...medicines, ...initialSearchResult]);
      }

      // if blank search returned too few, seed with short letter searches
      if (!medicines || medicines.length < INITIAL_COUNT) {
        const seeds = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
        const merged = new Map();
        (medicines || []).forEach(m => merged.set(m.stock_id, m));

        for (let s of seeds) {
          if (merged.size >= INITIAL_COUNT) break;
          try {
            const more = await searchMedicines(s, index);
            (more || []).forEach(m => {
              const key = m.stock_id;
              if (key && !merged.has(key)) merged.set(key, m);
            });
          } catch (err) {
            // ignore seed error
          }
        }
        medicines = normalizeAndSort(Array.from(merged.values())).slice(0, INITIAL_COUNT);
      }

      // include current selected if missing (important if it's no longer in search results)
      const currentSelected = selectedMedicines[index];
      let finalList = medicines || [];
      if (currentSelected?.stock_id) {
        const exists = finalList.find(m => m.stock_id === currentSelected.stock_id);
        if (!exists) finalList = normalizeAndSort([currentSelected, ...finalList]);
      }

      setRowOptions(prev => ({ ...prev, [index]: finalList }));
      isInitializedRef.current[index] = true;
    } catch (error) {
      console.error('Initial load failed:', error);
      setRowOptions(prev => ({ ...prev, [index]: [] }));
    } finally {
      setLoadingStates(prev => {
        const newState = { ...prev };
        delete newState[index];
        return newState;
      });
    }
  }, [searchMedicines, selectedMedicines, normalizeAndSort, baseOptions, selectedStockIds]);

  // Debounced search handler with better state management
  const loadStockLazy = useCallback((e, index) => {
    const rawFilter = (e?.filter ?? "");
    const searchTerm = rawFilter.toLowerCase().trim();

    // Clear previous timeout
    if (searchTimeoutRef.current[index]) {
      clearTimeout(searchTimeoutRef.current[index]);
    }

    // If empty search and not initialized, load initial options
    if (!searchTerm && !isInitializedRef.current[index]) {
      loadInitialOptions(index);
      return;
    }

    // If empty search but already initialized, reset to initial filtered base options
    if (!searchTerm && isInitializedRef.current[index]) {
      setStockFilters(prev => ({ ...prev, [index]: rawFilter }));      // Filter base options to exclude selected items
      const initialOptions = baseOptions.filter(opt => !selectedStockIds.includes(opt.stock_id));
      setRowOptions(prev => {
        const prevList = prev[index] || [];
        if (areOptionsEqual(prevList, initialOptions)) return prev;
        return { ...prev, [index]: initialOptions };
      });
      return;
    }

    setLoadingStates(prev => ({ ...prev, [index]: true }));

    searchTimeoutRef.current[index] = setTimeout(async () => {
      try {
        const medicines = await searchMedicines(searchTerm, index);

        // ensure current chosen medicine for this row is included so dropdown doesn't drop selection
        const currentSelected = selectedMedicines[index];
        let finalList = medicines || [];

        if (currentSelected?.stock_id) {
          const exists = finalList.find(m => m.stock_id === currentSelected.stock_id);
          if (!exists) {
            // merge selected at front then normalize/sort
            // Ensure `currentSelected` is itself normalized before merging if it hasn't been already
            finalList = normalizeAndSort([normalizeAndSort([currentSelected])[0], ...finalList]); // Re-normalize currentSelected
          }
        }

        // If there are no results for a typed search, show placeholder
        if ((!finalList || finalList.length === 0) && searchTerm) {
          const placeholder = makeNoResultsPlaceholder(searchTerm);
          finalList = [placeholder];
        }

        // Update options
        setRowOptions(prev => {
          const prevList = prev[index] || [];
          if (areOptionsEqual(prevList, finalList)) return prev;
          return { ...prev, [index]: finalList };
        });

        // store the typed filter (used to control filterValue)
        setStockFilters(prev => ({ ...prev, [index]: searchTerm }));

        // Mark as initialized after first search
        isInitializedRef.current[index] = true;

      } catch (error) {
        console.error('Lazy load failed:', error);
        setRowOptions(prev => ({ ...prev, [index]: prev[index] || [] }));
      } finally {
        setLoadingStates(prev => {
          const newState = { ...prev };
          delete newState[index];
          return newState;
        });
      }
    }, 130);

  }, [searchMedicines, selectedMedicines, normalizeAndSort, loadInitialOptions, baseOptions, selectedStockIds]);

  // Refresh options for other rows
  const refreshOtherRows = useCallback((excludeIndex) => {
    setTimeout(() => {
      selectedMedicines.forEach(async (_, rowIndex) => {
        if (rowIndex !== excludeIndex && isInitializedRef.current[rowIndex]) {
          const currentFilter = stockFilters[rowIndex] || '';
          const medicines = await searchMedicines(currentFilter, rowIndex);
          setRowOptions(prev => {
            const prevList = prev[rowIndex] || [];
            if (areOptionsEqual(prevList, medicines)) return prev;
            return {
              ...prev,
              [rowIndex]: medicines
            };
          });
        }
      });
    }, 100);
  }, [selectedMedicines, stockFilters, searchMedicines]);

  // Update medicine selection with validation
  const updateMedicineSelection = useCallback((index, stockId) => {
    if (!stockId) {
      // Clear selection (user pressed clear)
      setSelectedMedicines(prev => {
        const updated = [...prev];
        // Only clear if an item exists at this index to prevent creating empty objects
        if (updated[index]) {
          updated[index] = {
            stock_id: '',
            product_id: '',
            quantity: 1,
            unitType: 'product',
            dosageTimes: '',
            product_name: '',
          };
        }
        return updated;
      });
      // Important: if clearing, also refresh other rows because this item is now available
      refreshOtherRows(index);
      return;
    }

    // Find medicine in current options (row-specific search results) or base options

    // Find medicine in current options (row-specific search results) or base options
    const currentOptions = rowOptions[index] || [];
    // Combine ALL potential sources for the selected medicine details
    const allPotentialOptions = normalizeAndSort([...currentOptions, ...baseOptions, selectedMedicines[index]]); // Added selectedMedicines[index] as a source
    const selectedMedicineDetails = allPotentialOptions.find(med => med.stock_id === stockId);

    if (!selectedMedicineDetails) { // Renamed to selectedMedicineDetails
      showGlobalToast?.({
        severity: 'warn',
        summary: 'Medicine Not Found',
        detail: 'Please select from the available options.',
        life: 3000
      });
      return;
    }

    // Check if already selected in another row
    const alreadySelectedIndex = selectedMedicines.findIndex((med, idx) =>
      idx !== index && med?.stock_id === stockId
    );

    if (alreadySelectedIndex !== -1) {
      showGlobalToast?.({
        severity: 'warn',
        summary: 'Already Selected',
        detail: 'This medicine is already selected in another row.',
        life: 3000
      });
      return;
    }

    // Commit the selection
    setSelectedMedicines(prev => {
      const updated = [...prev];
      const existingMed = updated[index] || {};

      updated[index] = {
        stock_id: stockId,
        product_id: selectedMedicineDetails.product_id || '', // Use selectedMedicineDetails
        product_name: selectedMedicineDetails.name || selectedMedicineDetails.product_name || '',
        batchNumber: selectedMedicineDetails.batchNumber,
        doses: selectedMedicineDetails.doses,
        totalStock: selectedMedicineDetails.totalStock || 0,
        stockWarning: selectedMedicineDetails.stockWarning || 0,
        totalPacking: selectedMedicineDetails.totalPacking || 0,
        packing: selectedMedicineDetails.packing || 0,
        formula: selectedMedicineDetails.formula || '',
        quantity: existingMed.quantity || 1,
        unitType: existingMed.unitType || 'product',
        dosageTimes: existingMed.dosageTimes || '',
        productObj: {
          name: selectedMedicineDetails.name || selectedMedicineDetails.product_name,
          formula: selectedMedicineDetails.formula,
          _id: selectedMedicineDetails.product_id, // Include product_id for productObj
        }
      };

      return updated;
    });

    // Clear the filter for this row after successful selection
    setStockFilters(prev => ({ ...prev, [index]: '' }));

    // Refresh other rows so they exclude this selection
    refreshOtherRows(index);

  }, [rowOptions, selectedMedicines, showGlobalToast, refreshOtherRows, normalizeAndSort, baseOptions]);

  // Add new medicine row
  const addMedicine = useCallback(() => {
    const newIndex = selectedMedicines.length;

    setSelectedMedicines(prev => [...prev, {
      stock_id: '',
      product_id: '',
      product_name: '',
      dosageTimes: '',
      unitType: 'product',
      quantity: 1
    }]);

    // Initialize the new row with initial options
    setTimeout(() => {
      loadInitialOptions(newIndex);
    }, 50);
  }, [selectedMedicines.length, loadInitialOptions]);

  // Remove medicine with proper cleanup
  const removeMedicine = useCallback((index) => {
    const removedMedicine = selectedMedicines[index];

    setSelectedMedicines(prev => prev.filter((_, i) => i !== index));

    // Clean up states and reindex maps
    setRowOptions(prev => {
      const newOptions = { ...prev };
      const reIndexed = {};
      Object.keys(newOptions).forEach(key => {
        const keyIndex = parseInt(key, 10);
        if (keyIndex > index) {
          reIndexed[keyIndex - 1] = newOptions[key];
        } else if (keyIndex < index) {
          reIndexed[keyIndex] = newOptions[key];
        }
      });
      return reIndexed;
    });

    setStockFilters(prev => {
      const newFilters = { ...prev };
      const reIndexed = {};
      Object.keys(newFilters).forEach(key => {
        const keyIndex = parseInt(key, 10);
        if (keyIndex > index) {
          reIndexed[keyIndex - 1] = newFilters[key];
        } else if (keyIndex < index) {
          reIndexed[keyIndex] = newFilters[key];
        }
      });
      return reIndexed;
    });

    setLoadingStates(prev => {
      const newStates = { ...prev };
      const reIndexed = {};
      Object.keys(newStates).forEach(key => {
        const keyIndex = parseInt(key, 10);
        if (keyIndex > index) {
          reIndexed[keyIndex - 1] = newStates[key];
        } else if (keyIndex < index) {
          reIndexed[keyIndex] = newStates[key];
        }
      });
      return reIndexed;
    });

    const newInitialized = {};
    Object.keys(isInitializedRef.current).forEach(key => {
      const keyIndex = parseInt(key, 10);
      if (keyIndex > index) {
        newInitialized[keyIndex - 1] = isInitializedRef.current[key];
      } else if (keyIndex < index) {
        newInitialized[keyIndex] = isInitializedRef.current[key];
      }
    });
    isInitializedRef.current = newInitialized;

    // If medicine was selected, refresh all rows to show it as available again
    if (removedMedicine?.stock_id) {
      setTimeout(() => {
        // Iterate over the *new* length of selectedMedicines
        selectedMedicines.filter((_, i) => i !== index).forEach((_, newRowIndex) => {
          // The actual index for existing items after removal might be `newRowIndex`
          // We need to fetch/update options for all remaining rows.
          const currentFilter = stockFilters[newRowIndex] || ''; // Use the re-indexed filter

          if (currentFilter) {
            // If there was an active filter, re-run the search
            searchMedicines(currentFilter, newRowIndex).then(updatedOptions => {
              setRowOptions(prev => {
                const prevList = prev[newRowIndex] || [];
                if (areOptionsEqual(prevList, updatedOptions)) return prev;
                return { ...prev, [newRowIndex]: updatedOptions };
              });
            }).catch(err => console.error(`Error refreshing row ${newRowIndex} after remove:`, err));
          } else if (isInitializedRef.current[newRowIndex]) {
            // If no filter, but row was initialized, reload initial options (which will filter out new selections)
            loadInitialOptions(newRowIndex);
          } else {
            // If not initialized and no filter, just set filtered base options
            const filteredBaseOptions = baseOptions.filter(opt =>
              !selectedMedicines.filter((_, i) => i !== index).some(sMed => sMed.stock_id === opt.stock_id)
            );
            setRowOptions(prev => {
              const prevList = prev[newRowIndex] || [];
              if (areOptionsEqual(prevList, filteredBaseOptions)) return prev;
              return { ...prev, [newRowIndex]: filteredBaseOptions };
            });
          }
        });
      }, 100);
    }
  }, [selectedMedicines, stockFilters, searchMedicines, baseOptions, selectedStockIds, rowOptions, isInitializedRef]); // Added isInitializedRef and rowOptions to deps

  // Bulk import from disease templates
  const bulkImportDiseaseProducts = useCallback(async (products = [], opts = {}) => {
    const { append = true, mergeDuplicates = true } = opts;

    if (!products || products.length === 0) {
      showGlobalToast?.({
        severity: 'warn',
        summary: 'No Products',
        detail: 'No products to import.',
        life: 3000
      });
      return;
    }

    const incoming = products.map(item => {
      const product = item.product || {};
      const stockId = product.stockId || product._id || item.stockId || '';
      const productId = product.productId || item.productId || product._id || '';

      return {
        stock_id: stockId,
        product_id: productId,
        product_name: product.name || item.product_name || '',
        quantity: Math.max(1, Number(item.quantity || 1)),
        unitType: item.unit || item.unitType || 'product',
        dosageTimes: item.dosageTimes || '',
        packing: product.packing || 0,
        totalStock: product.currentStock || product.totalStock || 0,
        totalPacking: product.totalPacking || 0,
        batchNumber: product.batchNumber || item.batchNumber || '',
        formula: product.formula || '',
        productObj: product,
      };
    }).filter(med => med.stock_id);

    if (incoming.length === 0) {
      showGlobalToast?.({
        severity: 'warn',
        summary: 'Invalid Products',
        detail: 'No valid products found to import.',
        life: 3000
      });
      return;
    }

    setSelectedMedicines(prev => {
      let result;

      if (!append) {
        result = incoming;
      } else if (mergeDuplicates) {
        const merged = new Map();
        prev.forEach(med => {
          if (med.stock_id) merged.set(med.stock_id, { ...med });
        });
        incoming.forEach(med => {
          if (merged.has(med.stock_id)) {
            const existing = merged.get(med.stock_id);
            merged.set(med.stock_id, {
              ...existing,
              quantity: existing.quantity + med.quantity
            });
          } else {
            merged.set(med.stock_id, med);
          }
        });
        result = Array.from(merged.values());
      } else {
        const existingIds = new Set(prev.map(m => m.stock_id).filter(Boolean));
        const newMeds = incoming.filter(m => !existingIds.has(m.stock_id));
        result = [...prev, ...newMeds];
      }

      // Proactively populate rowOptions for imported items
      // For performance, we'll ensure the imported item itself is an option
      // and consider it 'initialized'
      setRowOptions(prevRowOptions => {
        const updatedRowOptions = { ...prevRowOptions };
        result.forEach((med, index) => {
          if (med.stock_id) {
            const newOption = {
              name: med.product_name,
              label: med.product_name,
              stock_id: med.stock_id,
              product_id: med.product_id,
              totalStock: med.totalStock,
              packing: med.packing,
              product_name: med.product_name,
              batchNumber: med.batchNumber,
              formula: med.formula,
            };
            updatedRowOptions[index] = updatedRowOptions[index] || [];
            if (!updatedRowOptions[index].some(opt => opt.stock_id === med.stock_id)) {
              updatedRowOptions[index].push(newOption);
            }
            // Mark this row as initialized
            isInitializedRef.current[index] = true;
          }
        });
        return updatedRowOptions;
      });

      return result;
    });

    // After state update, also refresh other rows
    // This needs a slight delay to ensure selectedMedicines state is fully updated.
    setTimeout(() => {
      // Reset initialization for ALL rows so they re-evaluate
      isInitializedRef.current = {};

      // Trigger a refresh for all rows based on the new selectedMedicines.
      // Iterate over the *current* length of selectedMedicines (which now includes imported ones)
      // and call `loadStockLazy` (or `loadInitialOptions`) for each.
      selectedMedicines.forEach((med, rowIndex) => { // Iterate over the newly set selectedMedicines
        const currentFilter = stockFilters[rowIndex] || ''; // Use any existing filter
        if (currentFilter) {
          loadStockLazy({ filter: currentFilter }, rowIndex);
        } else {
          loadInitialOptions(rowIndex);
        }
      });

      // Also ensure any existing rowOptions are updated if they were initialized before
      // This makes sure the newly added items are *excluded* from options of other rows
      refreshOtherRows(-1); // Pass -1 to indicate refreshing all rows to update exclusions
    }, 200);


    showGlobalToast?.({
      severity: 'success',
      summary: 'Products Imported',
      detail: `Successfully imported ${incoming.length} product(s).`,
      life: 3000
    });

  }, [showGlobalToast, normalizeAndSort, loadInitialOptions, loadStockLazy, refreshOtherRows, selectedMedicines, stockFilters]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      Object.values(searchTimeoutRef.current).forEach(timeout => {
        clearTimeout(timeout);
      });
      searchCacheRef.current.clear();
      isInitializedRef.current = {};
    };
  }, []);

  return {
    selectedMedicines,
    stockFilters,
    rowOptions,
    baseOptions,
    loadingStates,
    setSelectedMedicines,
    updateMedicineSelection,
    loadStockLazy,
    setStockFilters,
    setRowOptions,
    addMedicine,
    removeMedicine,
    bulkImportDiseaseProducts,
    loadInitialOptions,
    searchMedicines, // Expose the internal searchMedicines for potential external use
  };
};