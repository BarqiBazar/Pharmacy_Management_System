import RefundErrorBoundary from "./RefundErrorBoundary";
import { RefundDialog } from "./RefundDialog";

export const RefundDialogWrapper = (props) => {
    return (
        <RefundErrorBoundary onClose={props.onHide}>
            <RefundDialog {...props} />
        </RefundErrorBoundary>
    );
};