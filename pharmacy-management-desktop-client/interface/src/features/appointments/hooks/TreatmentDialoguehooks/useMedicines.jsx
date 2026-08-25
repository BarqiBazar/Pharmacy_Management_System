import React from "react";
import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import { useStock } from "../../../stock/hooks/useStock";
import { useApiCache } from '../Performancehooks/useApiCache';

export const useMedicines = (showGlobalToast) => {
  const [selectedMedicines, setSelectedMedicines] = useState([]);
  const [stockFilters, setStockFilters] = useState({});
  const [rowOptions, setRowOptions] = useState({});
  const [loadingStates, setLoadingStates] = useState({});
  const [rowPages, setRowPages] = useState({});
  const [rowHasMore, setRowHasMore] = useState({});
  const { searchMedicine } = useStock();
  const searchTimeoutRef = useRef({});
  const searchCacheRef = useRef(new Map());
  const isInitializedRef = useRef({});

  // Global base set — initial 100 medicines for fast row open
  const {
    data: globalMedicinesResponse,
    loading: globalBaseOptionsLoading,
  } = useApiCache(
    'baseMedicines',
    () => searchMedicine('', 0, 100),
    [],
    60 * 1000  // 1-minute TTL so stock quantities stay reasonably fresh after POS sales
  );

  const normalizeAndSort = useCallback((medicines = []) => {
    const normalized = medicines
      .map(m => {
        const name = (m?.name || m?.product?.name || m?.product_name || "").toString();
        return {
          ...m,
          name,
          label: m?.label || name,
          product_name: m?.product_name || m?.name || m?.product?.name || "",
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
      .filter(m => m && m.name && (m.stock_id || m.product_id));

    normalized.sort((a, b) => {
      const A = (a.name || "").toLowerCase();
      const B = (b.name || "").toLowerCase();
      if (A < B) return -1;
      if (A > B) return 1;
      return 0;
    });

    return normalized;
  }, []);

  const baseOptions = useMemo(() => {
    if (globalBaseOptionsLoading || !globalMedicinesResponse) return [];

    let medicines = Array.isArray(globalMedicinesResponse)
      ? globalMedicinesResponse
      : (globalMedicinesResponse.medicines || globalMedicinesResponse.items || globalMedicinesResponse.data || []);

    medicines = medicines.filter(med => med && ((med.totalStock || 0) > 0 || (med.currentStock || 0) > 0));
    return normalizeAndSort(medicines);
  }, [globalMedicinesResponse, globalBaseOptionsLoading, normalizeAndSort]);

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

  const makeNoResultsPlaceholder = (searchTerm) => ({
    stock_id: '__no_results__',
    label: `No medicines found for "${searchTerm}" — keep typing`,
    name: `No results`,
    disabled: true,
  });

  const selectedStockIds = useMemo(() => {
    return selectedMedicines.map(med => med?.stock_id).filter(Boolean);
  }, [selectedMedicines]);

  // Core search — returns { medicines, hasMore }. page param enables pagination.
  const searchMedicines = useCallback(async (searchTerm = '', rowIndex = -1, page = 0) => {
    const excludeIds = selectedStockIds.filter((id, idx) => idx !== rowIndex);
    const cacheKey = `${searchTerm}-p${page}-${excludeIds.join(',')}`;

    const cached = searchCacheRef.current.get(cacheKey);
    if (cached && (Date.now() - cached.timestamp < 30000)) {
      return cached.data;
    }

    try {
      setLoadingStates(prev => ({ ...prev, [rowIndex]: true }));

      const result = await searchMedicine(searchTerm, page, 10, excludeIds);

      let medicines = [];
      let hasMore = false;
      if (Array.isArray(result)) {
        medicines = result;
      } else if (result && typeof result === 'object') {
        medicines = result.medicines || result.items || result.data || [];
        hasMore = result.hasMore || false;
      }

      medicines = medicines.filter(med => med && ((med.totalStock || 0) > 0 || (med.currentStock || 0) > 0));
      medicines = normalizeAndSort(medicines);

      const data = { medicines, hasMore };
      searchCacheRef.current.set(cacheKey, { data, timestamp: Date.now() });
      if (searchCacheRef.current.size > 60) {
        const oldestKey = searchCacheRef.current.keys().next().value;
        searchCacheRef.current.delete(oldestKey);
      }

      return data;
    } catch (error) {
      console.error('Medicine search failed:', error);
      showGlobalToast?.({
        severity: 'error',
        summary: 'Search Error',
        detail: 'Failed to search medicines. Please try again.',
        life: 3000,
      });
      return { medicines: [], hasMore: false };
    } finally {
      setLoadingStates(prev => {
        const s = { ...prev };
        delete s[rowIndex];
        return s;
      });
    }
  }, [selectedStockIds, searchMedicine, showGlobalToast, normalizeAndSort]);

  // Load initial options — uses baseOptions, falls back to server page 0 (no seed spam)
  const loadInitialOptions = useCallback(async (index) => {
    if (isInitializedRef.current[index]) return;

    try {
      setLoadingStates(prev => ({ ...prev, [index]: true }));

      let medicines = baseOptions.filter(opt => !selectedStockIds.includes(opt.stock_id));

      // Only go to server if we have no base options at all
      if (medicines.length === 0) {
        const { medicines: fetched, hasMore } = await searchMedicines('', index, 0);
        medicines = normalizeAndSort([...medicines, ...fetched]);
        setRowHasMore(prev => ({ ...prev, [index]: hasMore }));
        setRowPages(prev => ({ ...prev, [index]: 0 }));
      }

      const currentSelected = selectedMedicines[index];
      if (currentSelected?.stock_id) {
        const exists = medicines.find(m => m.stock_id === currentSelected.stock_id);
        if (!exists) medicines = normalizeAndSort([currentSelected, ...medicines]);
      }

      setRowOptions(prev => ({ ...prev, [index]: medicines }));
      isInitializedRef.current[index] = true;
    } catch (error) {
      console.error('Initial load failed:', error);
      setRowOptions(prev => ({ ...prev, [index]: [] }));
    } finally {
      setLoadingStates(prev => {
        const s = { ...prev };
        delete s[index];
        return s;
      });
    }
  }, [searchMedicines, selectedMedicines, normalizeAndSort, baseOptions, selectedStockIds]);

  // Debounced search — replaces options on new search term, resets page to 0
  const loadStockLazy = useCallback((e, index) => {
    const rawFilter = (e?.filter ?? "");
    const searchTerm = rawFilter.toLowerCase().trim();

    if (searchTimeoutRef.current[index]) clearTimeout(searchTimeoutRef.current[index]);

    if (!searchTerm && !isInitializedRef.current[index]) {
      loadInitialOptions(index);
      return;
    }

    if (!searchTerm && isInitializedRef.current[index]) {
      setStockFilters(prev => ({ ...prev, [index]: rawFilter }));
      const initialOptions = baseOptions.filter(opt => !selectedStockIds.includes(opt.stock_id));
      setRowOptions(prev => {
        const prevList = prev[index] || [];
        if (areOptionsEqual(prevList, initialOptions)) return prev;
        return { ...prev, [index]: initialOptions };
      });
      setRowPages(prev => ({ ...prev, [index]: 0 }));
      setRowHasMore(prev => ({ ...prev, [index]: false }));
      return;
    }

    // Update filterValue immediately so the controlled Dropdown input stays in sync
    setStockFilters(prev => ({ ...prev, [index]: searchTerm }));
    setLoadingStates(prev => ({ ...prev, [index]: true }));

    searchTimeoutRef.current[index] = setTimeout(async () => {
      try {
        const { medicines, hasMore } = await searchMedicines(searchTerm, index, 0);

        // New search term → reset pagination
        setRowPages(prev => ({ ...prev, [index]: 0 }));
        setRowHasMore(prev => ({ ...prev, [index]: hasMore }));

        const currentSelected = selectedMedicines[index];
        let finalList = medicines || [];

        if (currentSelected?.stock_id) {
          const exists = finalList.find(m => m.stock_id === currentSelected.stock_id);
          if (!exists) {
            finalList = normalizeAndSort([normalizeAndSort([currentSelected])[0], ...finalList]);
          }
        }

        if (finalList.length === 0 && searchTerm) {
          finalList = [makeNoResultsPlaceholder(searchTerm)];
        }

        setRowOptions(prev => {
          const prevList = prev[index] || [];
          if (areOptionsEqual(prevList, finalList)) return prev;
          return { ...prev, [index]: finalList };
        });

        isInitializedRef.current[index] = true;
      } catch (error) {
        console.error('Lazy load failed:', error);
        setRowOptions(prev => ({ ...prev, [index]: prev[index] || [] }));
      } finally {
        setLoadingStates(prev => {
          const s = { ...prev };
          delete s[index];
          return s;
        });
      }
    }, 130);
  }, [searchMedicines, selectedMedicines, normalizeAndSort, loadInitialOptions, baseOptions, selectedStockIds]);

  // Append next page results to existing options (infinite scroll)
  const loadMoreMedicines = useCallback(async (index) => {
    if (!rowHasMore[index] || loadingStates[index]) return;

    const currentPage = rowPages[index] || 0;
    const nextPage = currentPage + 1;
    const searchTerm = stockFilters[index] || '';

    setLoadingStates(prev => ({ ...prev, [index]: true }));
    try {
      const { medicines: newMedicines, hasMore } = await searchMedicines(searchTerm, index, nextPage);

      setRowOptions(prev => {
        const existing = prev[index] || [];
        const existingIds = new Set(existing.map(m => m.stock_id).filter(Boolean));
        const fresh = newMedicines.filter(m => m.stock_id && !existingIds.has(m.stock_id));
        if (fresh.length === 0) return prev;
        return { ...prev, [index]: [...existing, ...fresh] };
      });

      setRowPages(prev => ({ ...prev, [index]: nextPage }));
      setRowHasMore(prev => ({ ...prev, [index]: hasMore }));
    } catch (error) {
      console.error('Load more failed:', error);
    } finally {
      setLoadingStates(prev => {
        const s = { ...prev };
        delete s[index];
        return s;
      });
    }
  }, [rowHasMore, rowPages, stockFilters, searchMedicines, loadingStates]);

  const refreshOtherRows = useCallback((excludeIndex) => {
    setTimeout(() => {
      selectedMedicines.forEach(async (_, rowIndex) => {
        if (rowIndex !== excludeIndex && isInitializedRef.current[rowIndex]) {
          const currentFilter = stockFilters[rowIndex] || '';
          const { medicines } = await searchMedicines(currentFilter, rowIndex, 0);
          setRowOptions(prev => {
            const prevList = prev[rowIndex] || [];
            if (areOptionsEqual(prevList, medicines)) return prev;
            return { ...prev, [rowIndex]: medicines };
          });
          setRowPages(prev => ({ ...prev, [rowIndex]: 0 }));
        }
      });
    }, 100);
  }, [selectedMedicines, stockFilters, searchMedicines]);

  const updateMedicineSelection = useCallback((index, stockId) => {
    if (!stockId) {
      setSelectedMedicines(prev => {
        const updated = [...prev];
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
      refreshOtherRows(index);
      return;
    }

    const currentOptions = rowOptions[index] || [];
    const allPotentialOptions = normalizeAndSort([...currentOptions, ...baseOptions, selectedMedicines[index]]);
    const selectedMedicineDetails = allPotentialOptions.find(med => med.stock_id === stockId);

    if (!selectedMedicineDetails) {
      showGlobalToast?.({
        severity: 'warn',
        summary: 'Medicine Not Found',
        detail: 'Please select from the available options.',
        life: 3000,
      });
      return;
    }

    const alreadySelectedIndex = selectedMedicines.findIndex((med, idx) =>
      idx !== index && med?.stock_id === stockId
    );

    if (alreadySelectedIndex !== -1) {
      showGlobalToast?.({
        severity: 'warn',
        summary: 'Already Selected',
        detail: 'This medicine is already selected in another row.',
        life: 3000,
      });
      return;
    }

    setSelectedMedicines(prev => {
      const updated = [...prev];
      const existingMed = updated[index] || {};
      updated[index] = {
        stock_id: stockId,
        product_id: selectedMedicineDetails.product_id || '',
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
          _id: selectedMedicineDetails.product_id,
        },
      };
      return updated;
    });

    setStockFilters(prev => ({ ...prev, [index]: '' }));
    refreshOtherRows(index);
  }, [rowOptions, selectedMedicines, showGlobalToast, refreshOtherRows, normalizeAndSort, baseOptions]);

  const addMedicine = useCallback(() => {
    const newIndex = selectedMedicines.length;
    setSelectedMedicines(prev => [...prev, {
      stock_id: '',
      product_id: '',
      product_name: '',
      dosageTimes: '',
      unitType: 'product',
      quantity: 1,
    }]);
    setTimeout(() => {
      loadInitialOptions(newIndex);
    }, 50);
  }, [selectedMedicines.length, loadInitialOptions]);

  const removeMedicine = useCallback((index) => {
    const removedMedicine = selectedMedicines[index];

    setSelectedMedicines(prev => prev.filter((_, i) => i !== index));

    const reindex = (obj) => {
      const result = {};
      Object.keys(obj).forEach(key => {
        const k = parseInt(key, 10);
        if (k < index) result[k] = obj[key];
        else if (k > index) result[k - 1] = obj[key];
      });
      return result;
    };

    setRowOptions(prev => reindex(prev));
    setStockFilters(prev => reindex(prev));
    setLoadingStates(prev => reindex(prev));
    setRowPages(prev => reindex(prev));
    setRowHasMore(prev => reindex(prev));
    isInitializedRef.current = reindex(isInitializedRef.current);

    if (removedMedicine?.stock_id) {
      setTimeout(() => {
        selectedMedicines.filter((_, i) => i !== index).forEach((_, newRowIndex) => {
          const currentFilter = stockFilters[newRowIndex] || '';
          if (currentFilter) {
            searchMedicines(currentFilter, newRowIndex, 0).then(({ medicines: updatedOptions }) => {
              setRowOptions(prev => {
                const prevList = prev[newRowIndex] || [];
                if (areOptionsEqual(prevList, updatedOptions)) return prev;
                return { ...prev, [newRowIndex]: updatedOptions };
              });
            }).catch(err => console.error(`Error refreshing row ${newRowIndex} after remove:`, err));
          } else if (isInitializedRef.current[newRowIndex]) {
            loadInitialOptions(newRowIndex);
          } else {
            const filtered = baseOptions.filter(opt =>
              !selectedMedicines.filter((_, i) => i !== index).some(m => m.stock_id === opt.stock_id)
            );
            setRowOptions(prev => {
              const prevList = prev[newRowIndex] || [];
              if (areOptionsEqual(prevList, filtered)) return prev;
              return { ...prev, [newRowIndex]: filtered };
            });
          }
        });
      }, 100);
    }
  }, [selectedMedicines, stockFilters, searchMedicines, baseOptions, loadInitialOptions]);

  const bulkImportDiseaseProducts = useCallback(async (products = [], opts = {}) => {
    const { append = true, mergeDuplicates = true } = opts;

    if (!products || products.length === 0) {
      showGlobalToast?.({ severity: 'warn', summary: 'No Products', detail: 'No products to import.', life: 3000 });
      return;
    }

    const allMapped = products.map(item => {
      const product = item.product || {};
      const stockId = product.stockId || product._id || item.stockId || '';
      const productId = product.productId || item.productId || product._id || '';
      // Prefer the fresh values (totalStock from live API) over the disease snapshot's currentStock
      const liveTotalStock = Number(product.totalStock ?? product.currentStock ?? 0);
      const liveTotalPacking = Number(product.totalPacking ?? 0);
      const unitType = item.unit || item.unitType || 'product';
      const isPiece = unitType === 'subUnit' || unitType === 'piece';
      const maxAvailable = isPiece ? liveTotalPacking : liveTotalStock;
      const requestedQty = Math.max(1, Number(item.quantity || 1));
      // Clamp quantity to available stock — never exceed what's in inventory
      const clampedQty = maxAvailable > 0 ? Math.min(requestedQty, maxAvailable) : 0;
      return {
        stock_id: stockId,
        product_id: productId,
        product_name: product.name || item.product_name || '',
        quantity: clampedQty,
        unitType: isPiece ? 'subUnit' : 'product',
        dosageTimes: item.dosageTimes || '',
        packing: Number(product.packing || 0),
        totalStock: liveTotalStock,
        totalPacking: liveTotalPacking,
        batchNumber: product.batchNumber || item.batchNumber || '',
        formula: product.formula || '',
        productObj: { ...product, totalStock: liveTotalStock, currentStock: liveTotalStock, totalPacking: liveTotalPacking },
      };
    }).filter(med => med.stock_id);

    // Skip out-of-stock entirely; their clampedQty would be 0 anyway
    const incoming = allMapped.filter(med => med.totalStock > 0 && med.quantity > 0);
    const skipped = allMapped.length - incoming.length;

    if (incoming.length === 0) {
      showGlobalToast?.({ severity: 'warn', summary: 'No Stock Available', detail: 'All selected disease medicines are out of stock.', life: 3000 });
      return;
    }

    if (skipped > 0) {
      showGlobalToast?.({ severity: 'warn', summary: 'Some Items Skipped', detail: `${skipped} out-of-stock medicine(s) were not imported.`, life: 4000 });
    }

    setSelectedMedicines(prev => {
      let result;
      if (!append) {
        result = incoming;
      } else if (mergeDuplicates) {
        const merged = new Map();
        prev.forEach(med => { if (med.stock_id) merged.set(med.stock_id, { ...med }); });
        incoming.forEach(med => {
          if (merged.has(med.stock_id)) {
            // Use FRESH stock data from incoming (live), then re-clamp combined qty
            const existing = merged.get(med.stock_id);
            const isPiece = existing.unitType === 'subUnit';
            const maxAvailable = isPiece ? med.totalPacking : med.totalStock;
            const sumQty = (existing.quantity || 0) + (med.quantity || 0);
            const clampedQty = maxAvailable > 0 ? Math.min(sumQty, maxAvailable) : 0;
            merged.set(med.stock_id, {
              ...existing,
              // Refresh live stock fields from the new import
              totalStock: med.totalStock,
              totalPacking: med.totalPacking,
              packing: med.packing,
              batchNumber: med.batchNumber || existing.batchNumber,
              productObj: med.productObj,
              quantity: clampedQty,
            });
          } else {
            merged.set(med.stock_id, med);
          }
        });
        result = Array.from(merged.values()).filter(m => (m.totalStock || 0) > 0 && (m.quantity || 0) > 0);
      } else {
        // Append-no-merge: also refresh stock data on existing matching rows so they don't keep stale values
        const incomingByStockId = new Map(incoming.map(m => [m.stock_id, m]));
        const updatedExisting = prev.map(med => {
          if (med.stock_id && incomingByStockId.has(med.stock_id)) {
            const live = incomingByStockId.get(med.stock_id);
            const isPiece = med.unitType === 'subUnit';
            const maxAvailable = isPiece ? live.totalPacking : live.totalStock;
            const clampedQty = maxAvailable > 0 ? Math.min(med.quantity || 1, maxAvailable) : 0;
            return {
              ...med,
              totalStock: live.totalStock,
              totalPacking: live.totalPacking,
              packing: live.packing,
              batchNumber: live.batchNumber || med.batchNumber,
              productObj: live.productObj,
              quantity: clampedQty,
            };
          }
          return med;
        }).filter(m => (m.totalStock || 0) > 0 && (m.quantity || 0) > 0);
        const existingIds = new Set(prev.map(m => m.stock_id).filter(Boolean));
        result = [...updatedExisting, ...incoming.filter(m => !existingIds.has(m.stock_id))];
      }

      setRowOptions(prevRowOptions => {
        const updated = { ...prevRowOptions };
        result.forEach((med, i) => {
          if (med.stock_id) {
            const opt = {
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
            updated[i] = updated[i] || [];
            if (!updated[i].some(o => o.stock_id === med.stock_id)) updated[i].push(opt);
            isInitializedRef.current[i] = true;
          }
        });
        return updated;
      });

      return result;
    });

    setTimeout(() => {
      isInitializedRef.current = {};
      selectedMedicines.forEach((_, rowIndex) => {
        const currentFilter = stockFilters[rowIndex] || '';
        if (currentFilter) loadStockLazy({ filter: currentFilter }, rowIndex);
        else loadInitialOptions(rowIndex);
      });
      refreshOtherRows(-1);
    }, 200);

    showGlobalToast?.({ severity: 'success', summary: 'Products Imported', detail: `Successfully imported ${incoming.length} product(s).`, life: 3000 });
  }, [showGlobalToast, normalizeAndSort, loadInitialOptions, loadStockLazy, refreshOtherRows, selectedMedicines, stockFilters]);

  useEffect(() => {
    return () => {
      Object.values(searchTimeoutRef.current).forEach(clearTimeout);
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
    rowHasMore,
    setSelectedMedicines,
    updateMedicineSelection,
    loadStockLazy,
    setStockFilters,
    setRowOptions,
    addMedicine,
    removeMedicine,
    bulkImportDiseaseProducts,
    loadInitialOptions,
    loadMoreMedicines,
    searchMedicines,
  };
};
