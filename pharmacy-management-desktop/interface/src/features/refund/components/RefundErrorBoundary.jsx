import React from "react";
import { Button } from "primereact/button";

class RefundErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null, errorInfo: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true };
    }

    componentDidCatch(error, errorInfo) {
        console.error('Refund Error Boundary caught an error:', error, errorInfo);
        this.setState({
            error: error,
            errorInfo: errorInfo
        });
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="flex flex-col items-center justify-center p-8 text-center">
                    <i className="pi pi-exclamation-triangle text-6xl text-red-400 mb-4"></i>
                    <h2 className="text-xl font-semibold text-gray-800 mb-2">
                        Something went wrong with the refund system
                    </h2>
                    <p className="text-gray-600 mb-6 max-w-md">
                        We encountered an unexpected error. Please try refreshing the page or contact support if the problem persists.
                    </p>

                    <div className="flex gap-3">
                        <Button
                            label="Try Again"
                            icon="pi pi-refresh"
                            onClick={() => {
                                this.setState({ hasError: false, error: null, errorInfo: null });
                                window.location.reload();
                            }}
                        />
                        <Button
                            label="Close Dialog"
                            icon="pi pi-times"
                            outlined
                            onClick={() => {
                                if (this.props.onClose) {
                                    this.props.onClose();
                                }
                                this.setState({ hasError: false, error: null, errorInfo: null });
                            }}
                        />
                    </div>

                    {process.env.NODE_ENV === 'development' && this.state.error && (
                        <details className="mt-6 w-full max-w-2xl">
                            <summary className="cursor-pointer text-sm text-gray-500 hover:text-gray-700">
                                Show Error Details (Development Mode)
                            </summary>
                            <pre className="mt-2 p-4 bg-gray-100 rounded text-xs text-left overflow-auto">
                                {this.state.error && this.state.error.toString()}
                                <br />
                                {this.state.errorInfo.componentStack}
                            </pre>
                        </details>
                    )}
                </div>
            );
        }

        return this.props.children;
    }
}

export default RefundErrorBoundary;