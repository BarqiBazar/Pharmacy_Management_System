import { Dialog } from "primereact/dialog";

export const ViewProductDialog = ({ visible, product, onHide }) => {
  return (
    <Dialog
      visible={visible}
      style={{ width: "70rem" }}
      header="Product Details"
      modal
      position="top"
      onHide={onHide}
      draggable={false}
    >
      <table className="w-full border-collapse border">
        <colgroup>
          <col width="40%" />
          <col width="60%" />
        </colgroup>
        <tbody>
          <tr className="">
            <td className="border py-4 px-2 font-semibold">Product Name</td>
            <td className="border py-4 px-2">{product?.name}</td>
          </tr>
          <tr className="">
            <td className="border py-4 px-2 font-semibold">Category</td>
            <td className="border py-4 px-2">{product?.category_name}</td>
          </tr>
          <tr className="">
            <td className="border py-4 px-2 font-semibold">Barcode / QR</td>
            <td className="border py-4 px-2">{product?.barcode || "-"}</td>
          </tr>
          <tr className="">
            <td className="border py-4 px-2 font-semibold">Manufacturer</td>
            <td className="border py-4 px-2">{product?.company}</td>
          </tr>
          <tr className="">
            <td className="border py-4 px-2 font-semibold">Generic Name (Formula)</td>
            <td className="border py-4 px-2">{product?.formula}</td>
          </tr>
          <tr className="">
            <td className="border py-4 px-2 font-semibold">Strength</td>
            <td className="border py-4 px-2">{product?.strength}</td>
          </tr>
          <tr className="">
            <td className="border py-4 px-2 font-semibold">Dosage Form</td>
            <td className="border py-4 px-2">{product?.dosageForm}</td>
          </tr>
          <tr className="">
            <td className="border py-4 px-2 font-semibold">Prescription Required</td>
            <td className="border py-4 px-2">{product?.scheduleFlag ? "Yes (Rx)" : "No"}</td>
          </tr>
          <tr className="">
            <td className="border py-4 px-2 font-semibold">Packing</td>
            <td className="border py-4 px-2">{product?.packing}</td>
          </tr>
          <tr className="">
            <td className="border py-4 px-2 font-semibold">Doses</td>
            <td className="border py-4 px-2">{product?.doses}</td>
          </tr>
          <tr className="">
            <td className="border py-4 px-2 font-semibold">Rack / Shelf No.</td>
            <td className="border py-4 px-2">{product?.shelfNumber}</td>
          </tr>
          <tr className="">
            <td className="border py-4 px-2 font-semibold">Uses</td>
            <td className="border py-4 px-2">{product?.uses}</td>
          </tr>
          <tr className="">
            <td className="border py-4 px-2 font-semibold">Side Effects</td>
            <td className="border py-4 px-2">{product?.sideEffects}</td>
          </tr>
        </tbody>
      </table>
    </Dialog>
  );
};
