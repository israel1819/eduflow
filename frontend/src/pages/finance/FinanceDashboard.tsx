import { Banknote, CreditCard, TrendingUp, AlertCircle, ArrowUpRight, Clock } from 'lucide-react';

const FinanceDashboard = () => {
    return (
        <div className="space-y-6 animate-in fade-in zoom-in duration-500 max-w-7xl mx-auto">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900 flex items-center gap-2">
                        <Banknote className="w-6 h-6 text-emerald-600" /> Financial Dashboard
                    </h1>
                    <p className="mt-1 text-sm text-gray-500">
                        Overview of revenue, pending dues, partial payments, and fee structures.
                    </p>
                </div>
                <button className="inline-flex items-center rounded-md bg-emerald-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 transition-colors">
                    Generate New Invoice
                </button>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                <div className="bg-white overflow-hidden shadow rounded-lg ring-1 ring-gray-200">
                    <div className="p-5">
                        <div className="flex items-center">
                            <div className="flex-shrink-0 bg-emerald-100 rounded-md p-3">
                                <CreditCard className="h-6 w-6 text-emerald-600" />
                            </div>
                            <div className="ml-5 w-0 flex-1">
                                <dl>
                                    <dt className="text-sm font-medium text-gray-500 truncate">Total Revenue Collected</dt>
                                    <dd className="flex items-baseline">
                                        <div className="text-2xl font-semibold text-gray-900">₹12,45,000</div>
                                        <span className="ml-2 text-sm font-medium text-green-600 flex items-center">
                                            <ArrowUpRight className="w-4 h-4" /> 12%
                                        </span>
                                    </dd>
                                </dl>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="bg-white overflow-hidden shadow rounded-lg ring-1 ring-gray-200">
                    <div className="p-5">
                        <div className="flex items-center">
                            <div className="flex-shrink-0 bg-amber-100 rounded-md p-3">
                                <Clock className="h-6 w-6 text-amber-600" />
                            </div>
                            <div className="ml-5 w-0 flex-1">
                                <dl>
                                    <dt className="text-sm font-medium text-gray-500 truncate">Pending Dues</dt>
                                    <dd className="flex items-baseline">
                                        <div className="text-2xl font-semibold text-gray-900">₹3,20,500</div>
                                    </dd>
                                </dl>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="bg-white overflow-hidden shadow rounded-lg ring-1 ring-gray-200">
                    <div className="p-5">
                        <div className="flex items-center">
                            <div className="flex-shrink-0 bg-blue-100 rounded-md p-3">
                                <CreditCard className="h-6 w-6 text-blue-600" />
                            </div>
                            <div className="ml-5 w-0 flex-1">
                                <dl>
                                    <dt className="text-sm font-medium text-gray-500 truncate">Partial Payments</dt>
                                    <dd className="flex items-baseline">
                                        <div className="text-2xl font-semibold text-gray-900">₹85,000</div>
                                    </dd>
                                </dl>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="bg-white overflow-hidden shadow rounded-lg ring-1 ring-gray-200">
                    <div className="p-5">
                        <div className="flex items-center">
                            <div className="flex-shrink-0 bg-red-100 rounded-md p-3">
                                <AlertCircle className="h-6 w-6 text-red-600" />
                            </div>
                            <div className="ml-5 w-0 flex-1">
                                <dl>
                                    <dt className="text-sm font-medium text-gray-500 truncate">Overdue Accounts</dt>
                                    <dd className="flex items-baseline">
                                        <div className="text-2xl font-semibold text-gray-900">42</div>
                                        <span className="ml-2 text-sm font-medium text-red-600 flex items-center">
                                            <ArrowUpRight className="w-4 h-4" /> 4
                                        </span>
                                    </dd>
                                </dl>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="bg-white shadow ring-1 ring-gray-200 sm:rounded-lg overflow-hidden">
                <div className="px-4 py-5 sm:px-6 flex justify-between items-center border-b border-gray-200 bg-gray-50">
                    <h3 className="text-base font-semibold leading-6 text-gray-900">Recent Transactions & Partial Dues</h3>
                </div>
                <div className="p-12 text-center text-gray-500 flex flex-col items-center">
                    <TrendingUp className="h-12 w-12 text-gray-300 mb-4" />
                    <h3 className="text-lg font-medium text-gray-900">No active transactions found</h3>
                    <p className="mt-1">Transaction tables and partial payment history will be populated here.</p>
                </div>
            </div>
        </div>
    );
};

export default FinanceDashboard;
