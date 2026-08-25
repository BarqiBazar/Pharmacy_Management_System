import { TransactionsDataTable } from "../../features/transaction/components/TransactionsDataTable";

const RefundsIndex = () => {
    return (
        <div className="">
            <TransactionsDataTable defaultStatus="refund" title="Refunds" />
        </div>
    );
};

export default RefundsIndex;
