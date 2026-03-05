import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { getStudentFees } from '../services/fees';
import { toast } from 'react-toastify';
import { IndianRupee, CreditCard, Clock, CheckCircle2, History, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';

const Fees = () => {
    const { user } = useAuth();
    const [selectedFee, setSelectedFee] = useState<string | null>(null);
    const [isProcessing, setIsProcessing] = useState(false);

    const { data: feesData, isLoading } = useQuery({
        queryKey: ['myFees'],
        queryFn: getStudentFees,
        enabled: user?.role === 'USER',
    });

    const feeRecords = feesData?.data || [];

    const totalPending = feeRecords
        .filter((f) => f.status === 'PENDING' || f.status === 'OVERDUE')
        .reduce((sum, curr) => sum + Number(curr.amount), 0);

    const totalPaid = feeRecords
        .filter((f) => f.status === 'PAID')
        .reduce((sum, curr) => sum + Number(curr.amount), 0);

    const pendingRecords = feeRecords.filter((f) => f.status === 'PENDING' || f.status === 'OVERDUE');
    const paymentHistory = feeRecords.filter((f) => f.status === 'PAID');

    const handlePayment = (feeId: string, amount: number) => {
        setIsProcessing(true);
        setSelectedFee(feeId);

        // Mock Razorpay / Payment Gateway Initialization
        setTimeout(() => {
            setIsProcessing(false);
            setSelectedFee(null);
            toast.info(`Payment Gateway initialized for ₹${amount}. Razorpay integration pending.`);
        }, 1500);
    };

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'PAID':
                return (
                    <span className="inline-flex items-center rounded-full bg-green-50 px-2.5 py-1.5 text-xs font-medium text-green-700 ring-1 ring-inset ring-green-600/20">
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Paid
                    </span>
                );
            case 'OVERDUE':
                return (
                    <span className="inline-flex items-center rounded-full bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-600/20">
                        <AlertCircle className="w-3.5 h-3.5 mr-1" /> Overdue
                    </span>
                );
            default:
                return (
                    <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20">
                        <Clock className="w-3.5 h-3.5 mr-1" /> Pending
                    </span>
                );
        }
    };

    return (
        <div className="space-y-6 animate-in fade-in zoom-in duration-500">
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-gray-900">Fees & Payments</h1>
                <p className="mt-1 text-sm text-gray-500">
                    Manage your upcoming fee dues and view payment history.
                </p>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="bg-white overflow-hidden rounded-xl shadow ring-1 ring-gray-200">
                    <div className="p-5">
                        <div className="flex items-center">
                            <div className="flex-shrink-0">
                                <div className="rounded-md bg-red-50 p-3">
                                    <Clock className="h-6 w-6 text-red-600" aria-hidden="true" />
                                </div>
                            </div>
                            <div className="ml-5 w-0 flex-1">
                                <dl>
                                    <dt className="text-sm font-medium text-gray-500 truncate">Total Pending Fees</dt>
                                    <dd>
                                        <div className="text-lg font-bold text-gray-900 flex items-center mt-1">
                                            <IndianRupee className="w-4 h-4 mr-0.5" />
                                            {isLoading ? '...' : totalPending.toLocaleString('en-IN')}
                                        </div>
                                    </dd>
                                </dl>
                            </div>
                        </div>
                    </div>
                    <div className="bg-gray-50 px-5 py-3">
                        <div className="text-sm text-gray-500 flex justify-between items-center">
                            <span>{pendingRecords.length} records pending</span>
                        </div>
                    </div>
                </div>

                <div className="bg-white overflow-hidden rounded-xl shadow ring-1 ring-gray-200">
                    <div className="p-5">
                        <div className="flex items-center">
                            <div className="flex-shrink-0">
                                <div className="rounded-md bg-green-50 p-3">
                                    <CheckCircle2 className="h-6 w-6 text-green-600" aria-hidden="true" />
                                </div>
                            </div>
                            <div className="ml-5 w-0 flex-1">
                                <dl>
                                    <dt className="text-sm font-medium text-gray-500 truncate">Total Amount Paid</dt>
                                    <dd>
                                        <div className="text-lg font-bold text-gray-900 flex items-center mt-1">
                                            <IndianRupee className="w-4 h-4 mr-0.5" />
                                            {isLoading ? '...' : totalPaid.toLocaleString('en-IN')}
                                        </div>
                                    </dd>
                                </dl>
                            </div>
                        </div>
                    </div>
                    <div className="bg-gray-50 px-5 py-3">
                        <div className="text-sm text-gray-500 flex justify-between items-center">
                            <span>{paymentHistory.length} successful payments</span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Pending Fees Table */}
                <div className="bg-white shadow ring-1 ring-gray-200 sm:rounded-lg overflow-hidden h-fit">
                    <div className="px-4 py-5 sm:px-6 border-b border-gray-200 bg-gray-50">
                        <h3 className="text-lg font-medium leading-6 text-gray-900 flex items-center">
                            <AlertCircle className="w-5 h-5 mr-2 text-amber-500" />
                            Pending Dues
                        </h3>
                    </div>
                    <ul role="list" className="divide-y divide-gray-200">
                        {isLoading ? (
                            <li className="py-6 text-center text-gray-500">
                                <div className="animate-pulse space-y-3">
                                    <div className="h-4 bg-gray-200 rounded w-1/4 mx-auto"></div>
                                    <div className="h-4 bg-gray-200 rounded w-1/2 mx-auto"></div>
                                </div>
                            </li>
                        ) : pendingRecords.length === 0 ? (
                            <li className="px-4 py-12 sm:px-6 text-center">
                                <CheckCircle2 className="mx-auto h-12 w-12 text-gray-300 mb-3" />
                                <p className="text-sm text-gray-500">You have no pending fee dues. Great job!</p>
                            </li>
                        ) : (
                            pendingRecords.map((fee) => (
                                <li key={fee.id} className="px-4 py-5 hover:bg-gray-50 transition-colors sm:px-6">
                                    <div className="flex items-center justify-between">
                                        <div className="flex justify-between w-full">
                                            <div>
                                                <div className="flex items-center space-x-2">
                                                    <p className="text-sm font-medium text-indigo-600 truncate">{fee.fee_type}</p>
                                                    {getStatusBadge(fee.status)}
                                                </div>
                                                <div className="mt-2 flex items-center text-sm text-gray-500">
                                                    <Clock className="mr-1.5 h-4 w-4 flex-shrink-0 text-gray-400" aria-hidden="true" />
                                                    <p>
                                                        Due on <time dateTime={fee.due_date}>{format(new Date(fee.due_date), 'MMM d, yyyy')}</time>
                                                    </p>
                                                </div>
                                                <p className="mt-1 text-xs text-gray-500">Semester: {fee.semester}</p>
                                            </div>
                                            <div className="ml-2 flex flex-col items-end">
                                                <p className="text-lg font-semibold text-gray-900 flex items-center">
                                                    <IndianRupee className="w-4 h-4 mr-0.5" />
                                                    {Number(fee.amount).toLocaleString('en-IN')}
                                                </p>
                                                <button
                                                    onClick={() => handlePayment(fee.id, fee.amount)}
                                                    disabled={isProcessing && selectedFee === fee.id}
                                                    className="mt-2 inline-flex items-center rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                                                >
                                                    {isProcessing && selectedFee === fee.id ? (
                                                        <span className="flex items-center">
                                                            <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                            </svg>
                                                            Processing
                                                        </span>
                                                    ) : (
                                                        <span className="flex items-center">
                                                            <CreditCard className="w-4 h-4 mr-1.5" /> Pay Now
                                                        </span>
                                                    )}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </li>
                            ))
                        )}
                    </ul>
                </div>

                {/* Payment History Table */}
                <div className="bg-white shadow ring-1 ring-gray-200 sm:rounded-lg overflow-hidden h-fit">
                    <div className="px-4 py-5 sm:px-6 border-b border-gray-200 bg-gray-50">
                        <h3 className="text-lg font-medium leading-6 text-gray-900 flex items-center">
                            <History className="w-5 h-5 mr-2 text-indigo-500" />
                            Payment History
                        </h3>
                    </div>
                    <ul role="list" className="divide-y divide-gray-200">
                        {isLoading ? (
                            <li className="py-6 text-center text-gray-500">
                                <div className="animate-pulse space-y-3">
                                    <div className="h-4 bg-gray-200 rounded w-1/4 mx-auto"></div>
                                    <div className="h-4 bg-gray-200 rounded w-1/2 mx-auto"></div>
                                </div>
                            </li>
                        ) : paymentHistory.length === 0 ? (
                            <li className="px-4 py-12 sm:px-6 text-center">
                                <History className="mx-auto h-12 w-12 text-gray-300 mb-3" />
                                <p className="text-sm text-gray-500">No payment history found.</p>
                            </li>
                        ) : (
                            paymentHistory.map((fee) => (
                                <li key={fee.id} className="px-4 py-4 sm:px-6 hover:bg-gray-50 transition-colors">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className="text-sm font-medium text-gray-900 truncate">{fee.fee_type}</p>
                                            <div className="mt-1 flex items-center text-xs text-gray-500">
                                                <CheckCircle2 className="mr-1 h-3 w-3 text-green-500" /> Paid on {fee.updated_at ? format(new Date(fee.updated_at), 'MMM d, yyyy') : format(new Date(fee.created_at), 'MMM d, yyyy')}
                                            </div>
                                            {fee.payment_id && (
                                                <p className="mt-1 text-xs text-gray-400 font-mono">Txn ID: {fee.payment_id}</p>
                                            )}
                                        </div>
                                        <div className="ml-2 flex flex-col items-end">
                                            <p className="text-sm font-medium text-gray-900 flex items-center">
                                                <IndianRupee className="w-3.5 h-3.5 mr-0.5" />
                                                {Number(fee.amount).toLocaleString('en-IN')}
                                            </p>
                                            <div className="mt-1">{getStatusBadge(fee.status)}</div>
                                        </div>
                                    </div>
                                </li>
                            ))
                        )}
                    </ul>
                </div>
            </div>
        </div>
    );
};

export default Fees;
