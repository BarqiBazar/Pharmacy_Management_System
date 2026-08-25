import { useState, useCallback, useMemo } from 'react';
import { useProcedure } from '@/features/procedures/hooks/useProcedure';
import { useLazyDropdownLoader } from '../Performancehooks/useLazyDropdownLoader';
import { useApiCache } from '../Performancehooks/useApiCache'; 

export const useProcedureData = (showGlobalToast) => {
  const { getAllProcedures } = useProcedure();
  
  // Use cached API calls instead of direct calls
  const {
    data: proceduresResponse,
    loading: proceduresLoading,
    refetch: refetchProcedures,
    invalidateCache
  } = useApiCache(
    'procedures',
    () => getAllProcedures(0, 1000, 'name', 1, ''),
    [] // No dependencies - load once on mount
  );

  const [procedureFilters, setProcedureFilters] = useState({});
  const [selectedProcedures, setSelectedProcedures] = useState([]);
  const { loadLazy } = useLazyDropdownLoader();

  // Memoize procedures array from API response
  const allProcedures = useMemo(() => {
    return proceduresResponse?.procedures || [];
  }, [proceduresResponse]);

  // Memoize available procedures for dropdowns
  const availableProcedures = useMemo(() => {
    if (!allProcedures.length) return [];
    
    return allProcedures.map((procedure) => ({
      name: procedure?.name,
      value: procedure?._id,
      types: procedure?.types || []
    }));
  }, [allProcedures]);

  const loadProceduresLazy = useCallback((e, index) =>
    loadLazy({
      e,
      index,
      fetchFn: getAllProcedures,
      rows: 1000,
      responseKey: 'procedures',
      setOptions: () => {}, // We use memoized availableProcedures instead
      setFilters: setProcedureFilters,
      extraFn: refetchProcedures,
      mapFn: (procedure) => ({
        name: procedure.name,
        value: procedure._id,
        types: procedure.types || []
      }),
    }), [getAllProcedures, refetchProcedures]);

  // Procedure management functions (same as before)
  const addProcedure = useCallback(() => {
    setSelectedProcedures(prev => [...prev, {
      id: '',
      type: '',
      fee: 0,
      comments: ''
    }]);
  }, []);

  const removeProcedure = useCallback((index) => {
    setSelectedProcedures(prev => prev.filter((_, i) => i !== index));
    setProcedureFilters(prev => {
      const newFilters = { ...prev };
      delete newFilters[index];
      return newFilters;
    });
  }, []);

  const updateProcedure = useCallback((index, updates) => {
    setSelectedProcedures(prev => {
      const newProcedures = [...prev];
      if (!newProcedures[index]) {
        newProcedures[index] = { id: '', type: '', fee: 0, comments: '' };
      }
      newProcedures[index] = { ...newProcedures[index], ...updates };
      return newProcedures;
    });
  }, []);

  const updateProcedureSelection = useCallback((index, procedureId) => {
    const selectedProcedure = availableProcedures.find(procedure => procedure.value === procedureId);

    setSelectedProcedures(prev => {
      const updated = [...prev];
      if (selectedProcedure) {
        updated[index] = {
          ...updated[index],
          id: procedureId,
          name: selectedProcedure.name,
          availableTypes: selectedProcedure.types || []
        };
      } else {
        updated[index] = updated[index] || {};
        updated[index].id = procedureId;
      }
      return updated;
    });

    setTimeout(() => {
      setProcedureFilters(prev => ({ ...prev, [index]: '' }));
    }, 100);
  }, [availableProcedures]);

  return {
    allProcedures,
    availableProcedures,
    procedureFilters,
    selectedProcedures,
    loading: proceduresLoading, // Expose loading state
    loadProceduresLazy,
    setProcedureFilters,
    setSelectedProcedures,
    addProcedure,
    removeProcedure,
    updateProcedure,
    updateProcedureSelection,
    // New methods for cache management
    refetchProcedures,
    invalidateCache
  };
};