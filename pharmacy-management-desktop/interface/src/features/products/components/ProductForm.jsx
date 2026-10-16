import { useState, useEffect, useContext } from "react";
import { InputText } from "primereact/inputtext";
import { Button } from "primereact/button";
import { InputNumber } from "primereact/inputnumber";
import { Dropdown } from "primereact/dropdown";
import { AutoComplete } from "primereact/autocomplete";
import { InputTextarea } from "primereact/inputtextarea";
import { Checkbox } from "primereact/checkbox";

import { useProduct } from "../hooks/useProduct";
import { useCategory } from "@/features/categories/hooks/useCategory";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";

// Pharmacy dosage forms (Phase 2)
const DOSAGE_FORMS = [
  "Tablet", "Capsule", "Syrup", "Suspension", "Injection",
  "Drops", "Cream", "Ointment", "Inhaler", "Sachet", "Other",
].map((v) => ({ label: v, value: v }));


/**
 * ProductForm component that handles both creation and editing
 */
export const ProductForm = ({
  initialData,
  onSuccess,
  onCancel,
  mode = "create", // 'create' or 'edit'
}) => {

  // State initialization
  const [formData, setFormData] = useState({
    name: initialData?.name || "",
    category: initialData?.category || null,
    formula: initialData?.formula || "",
    company: initialData?.company || "",
    packing: initialData?.packing || null,
    doses: initialData?.doses || "",
    shelfNumber: initialData?.shelfNumber || "",
    strength: initialData?.strength || "",
    dosageForm: initialData?.dosageForm || "",
    scheduleFlag: initialData?.scheduleFlag || false,
    barcode: initialData?.barcode || "",
    uses: initialData?.uses || "",
    sideEffects: initialData?.sideEffects || "",
  });

  const { showGlobalToast } = useContext(GlobalToastContext)

  const [categories, setCategories] = useState([]);
  const [productKeys, setProductKeys] = useState([]); // All products
  const [filteredProducts, setFilteredProducts] = useState([]); // Filtered suggestions
  const [filter, setFilter] = useState(""); // Track the filter input

  const { isLoading, createProduct, updateProduct, getProductKeys } =
    useProduct();
  const { getAllCategories } = useCategory();

  useEffect(() => {
    loadCategories();
    loadProductKeys();
  }, []);

  /**
   * Load Categories
   */
  const loadCategories = async () => {
    try {
      const response = await getAllCategories(0, 100, 'name', 1, "");
      setCategories(response?.categories);
    } catch (error) {
      console.error(error);
      setCategories([]);
      showGlobalToast({
        severity: 'error',
        summary: 'Error',
        detail: `Something went wrong...`,
        life: 3000,
      });
    }
  };

  /**
   * Load Product Keys
   */
  const loadProductKeys = async () => {
    try {
      const response = await getProductKeys();
      setProductKeys(response);
    } catch (error) {
      console.error(error);
      setProductKeys([]);
      showGlobalToast({
        severity: 'error',
        summary: 'Error',
        detail: `Something went wrong...`,
        life: 3000,
      });
    }
  };

  const loadCategoriesLazy = async (e) => {
    try {
      const rows = 100;
      const filterValue = e.filter || "";

      const response = await getAllCategories(0, rows, "name", 1, filterValue);

      if (response?.categories && response.categories.length > 0) {
        setCategories(response?.categories);
      } else {
        console.log("No Categories Found")
      }
      setFilter(filterValue);
    } catch (error) {
      console.error("Failed to load categories:", error);
      showGlobalToast({
        severity: 'error',
        summary: 'Error',
        detail: `Something went wrong...`,
        life: 3000,
      });
    }
  };

  /**
   * Filter Product Keys for AutoComplete
   */
  const searchProducts = (event) => {
    const query = event.query.toLowerCase();
    const results = productKeys.filter((product) =>
      product.productName.toLowerCase().includes(query)
    );
    setFilteredProducts(results);
  };

  useEffect(() => {
    if (categories.length > 0 && initialData?.category) {
      const selectedCategory = categories.find(
        (cat) => cat._id === initialData.category.id || cat._id === initialData.category._id
      );
      if (selectedCategory) {
        setFormData((prevData) => ({
          ...prevData,
          category: selectedCategory,
        }));
      }
    }
  }, [categories, initialData]);

  /**
   * Handle Submit
   */
  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        category_id: formData.category?._id || formData.category?.id,
      };
      delete payload.category; // do NOT send the whole object to backend

      if (mode === "edit" && initialData?._id) {
        let response = await updateProduct(initialData._id, formData);
        showGlobalToast({
          severity: 'success',
          summary: 'Success',
          detail: `${response?.message}`,
          life: 3000,
        });
      } else {
        let response = await createProduct(formData);
        showGlobalToast({
          severity: 'success',
          summary: 'Success',
          detail: `${response?.message}`,
          life: 3000,
        });
      }
      onSuccess?.();
      resetForm();
    } catch (error) {
      console.error(error);
      showGlobalToast({
        severity: 'error',
        summary: 'Error',
        detail: error?.response?.data?.message || 'Something went wrong.',
        life: 3000,
      });
    }
  };

  const handleInputChange = (e, field) => {
    setFormData({ ...formData, [field]: e.target.value });
  };

  const handleNumberChange = (e, field) => {
    setFormData({ ...formData, [field]: e.value });
  };

  const resetForm = () => {
    setFormData({
      name: "",
      category: null,
      formula: "",
      company: "",
      packing: null,
      doses: "",
      shelfNumber: "",
      strength: "",
      dosageForm: "",
      scheduleFlag: false,
      barcode: "",
      uses: "",
      sideEffects: "",
    });
  };

  return (
    <div className="w-full">
      <form onSubmit={handleSubmit}>
        <div className="flex items-center justify-center mb-3 gap-4">
          <div className="w-full">
            <label
              htmlFor="productName"
              className="block text-900 font-medium mb-2"
            >
              Product Name
            </label>
            <AutoComplete
              id="productName"
              field="productName" // Display productName in suggestions
              value={formData.name}
              suggestions={filteredProducts}
              completeMethod={searchProducts} // Filtering function
              placeholder="Product name"
              className="w-full mb-3 p-inputtext-sm"
              onChange={(e) =>
                setFormData({
                  ...formData,
                  name: e.value,
                })
              }
              required
            />
          </div>
          <div className="w-full">
            <label
              htmlFor="category"
              className="block text-900 font-medium mb-2"
            >
              Select Category
            </label>
            <Dropdown
              id="category"
              value={formData.category}
              options={categories || []}
              onChange={(e) => setFormData({ ...formData, category: e.value })}
              filter
              filterBy="name"
              filterValue={filter}
              lazy
              onFilter={(e) => loadCategoriesLazy(e)}
              optionLabel="name"
              placeholder="Select a category"
              className="w-full mb-3 p-inputtext-sm"
              required
            />
          </div>
          <div className="w-full">
            <label
              htmlFor="formula"
              className="block text-900 font-medium mb-2"
            >
              Generic Name (Formula)
            </label>
            <InputText
              id="formula"
              type="text"
              placeholder="Product formula"
              className="w-full mb-3 p-inputtext-sm"
              value={formData.formula}
              onChange={(e) => handleInputChange(e, "formula")}
              required
            />
          </div>
        </div>

        <div className="flex items-center justify-center mb-3 gap-4">
          <div className="w-full">
            <label
              htmlFor="company"
              className="block text-900 font-medium mb-2"
            >
              Manufacturer
            </label>
            <InputText
              id="company"
              type="text"
              placeholder="Product company"
              className="w-full p-inputtext-sm"
              value={formData.company}
              onChange={(e) => handleInputChange(e, "company")}
            />
          </div>
          <div className="w-full">
            <label
              htmlFor="packing"
              className="block text-900 font-medium mb-2"
            >
              Packing
            </label>
            <InputNumber
              id="packing"
              placeholder="Packing"
              className="w-full p-inputtext-sm"
              value={formData.packing}
              onChange={(e) => handleNumberChange(e, "packing")}
              min={0}
              minFractionDigits={0}
              maxFractionDigits={0}
              disabled={mode === "edit" && !initialData?.packing}
              tooltip={
                mode === "edit" && !initialData?.packing
                  ? "Packing cannot be added because it was not previously set."
                  : ""
              }
              tooltipOptions={{ position: "bottom" }}
            />
          </div>

          <div className="w-full">
            <label htmlFor="doses" className="block text-900 font-medium mb-2">
              Doses
            </label>
            <InputText
              id="doses"
              type="text"
              placeholder="Dose"
              className="w-full p-inputtext-sm"
              value={formData.doses}
              onChange={(e) => handleInputChange(e, "doses")}
            />
          </div>

          <div className="w-full">
            <label
              htmlFor="shelfNumber"
              className="block text-900 font-medium mb-2"
            >
              Rack / Shelf No.
            </label>
            <InputText
              id="shelfNumber"
              type="text"
              placeholder="Shelf Number"
              className="w-full p-inputtext-sm"
              value={formData.shelfNumber}
              onChange={(e) => handleInputChange(e, "shelfNumber")}
              required
            />
          </div>
        </div>

        <div className="flex items-center mb-3 gap-4">
          <div className="w-full">
            <label htmlFor="strength" className="block text-900 font-medium mb-2">
              Strength
            </label>
            <InputText
              id="strength"
              type="text"
              placeholder="e.g. 500mg"
              className="w-full p-inputtext-sm"
              value={formData.strength}
              onChange={(e) => handleInputChange(e, "strength")}
            />
          </div>

          <div className="w-full">
            <label htmlFor="dosageForm" className="block text-900 font-medium mb-2">
              Dosage Form
            </label>
            <Dropdown
              id="dosageForm"
              value={formData.dosageForm}
              options={DOSAGE_FORMS}
              onChange={(e) => setFormData({ ...formData, dosageForm: e.value })}
              placeholder="Select form"
              className="w-full p-inputtext-sm"
              showClear
            />
          </div>

          <div className="w-full">
            <label htmlFor="barcode" className="block text-900 font-medium mb-2">
              Barcode / QR Code
            </label>
            <InputText
              id="barcode"
              type="text"
              placeholder="Click here and scan the product"
              className="w-full p-inputtext-sm"
              value={formData.barcode}
              onChange={(e) => handleInputChange(e, "barcode")}
              // scanners send Enter after the code; don't let that submit the form
              onKeyDown={(e) => {
                if (e.key === "Enter") e.preventDefault();
              }}
            />
          </div>

          <div className="w-full flex items-center gap-2 pt-6">
            <Checkbox
              inputId="scheduleFlag"
              checked={formData.scheduleFlag}
              onChange={(e) => setFormData({ ...formData, scheduleFlag: e.checked })}
            />
            <label htmlFor="scheduleFlag" className="text-900 font-medium">
              Prescription required (Rx)
            </label>
          </div>
        </div>

        <div className="flex items-center justify-center mb-6 gap-4">
          <div className="w-full">
            <label htmlFor="uses" className="block text-900 font-medium mb-2">
              Uses
            </label>
            <InputTextarea
              autoResize
              id="uses"
              type="text"
              placeholder="Product Uses"
              className="w-full p-inputtext-sm"
              rows={5}
              value={formData.uses}
              onChange={(e) => handleInputChange(e, "uses")}
            />
          </div>
          <div className="w-full">
            <label
              htmlFor="sideEffects"
              className="block text-900 font-medium mb-2"
            >
              Side Effects
            </label>
            <InputTextarea
              autoResize
              id="sideEffects"
              type="text"
              placeholder="Side Effects"
              className="w-full p-inputtext-sm"
              rows={5}
              value={formData.sideEffects}
              onChange={(e) => handleInputChange(e, "sideEffects")}
            />
          </div>
        </div>

        <div className="flex gap-2 justify-end">
          {onCancel && (
            <Button
              type="button"
              label="Cancel"
              severity="secondary"
              outlined
              size="small"
              icon="pi pi-times"
              onClick={onCancel}
            />
          )}
          <Button
            type="submit"
            label={mode === "edit" ? "Save Changes" : "Create Product"}
            icon={mode === "edit" ? "pi pi-check" : "pi pi-plus"}
            loading={isLoading}
            size="small"
            disabled={isLoading}
          />
        </div>
      </form>
    </div>
  );
};
