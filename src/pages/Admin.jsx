import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { db, auth } from '../utils/firebase';
import { collection, getDocs, doc, deleteDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import {
  ShieldAlert,
  Trash2,
  ArrowLeft,
  Loader2,
  Store,
  ExternalLink,
  CheckCircle,
  Search,
  RotateCcw,
} from 'lucide-react';

const Admin = () => {
  const navigate = useNavigate();
  const [ads, setAds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoadingId, setActionLoadingId] = useState('');

  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const ADMIN_EMAIL = 'admin@alxbharat.com';

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user || user.email !== ADMIN_EMAIL) {
        navigate('/login');
        return;
      }
      fetchAds();
    });
    return () => unsubscribe();
  }, [navigate]);

  const fetchAds = async () => {
    try {
      setLoading(true);
      setError('');
      const querySnapshot = await getDocs(collection(db, 'ads'));
      const adsList = querySnapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      setAds(adsList);
    } catch (err) {
      console.error('Error fetching ads:', err);
      setError('Failed to load advertisements: ' + (err.message || 'Permission denied'));
    } finally {
      setLoading(false);
    }
  };

  const categories = useMemo(() => {
    const set = new Set();
    ads.forEach((ad) => {
      if (ad.category) {
        set.add(String(ad.category).toLowerCase());
      }
    });
    return Array.from(set).sort();
  }, [ads]);

  const filteredAds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ads.filter((ad) => {
      const titleMatch = !q || (ad.title || '').toLowerCase().includes(q);
      const adStatus = (ad.status || '').toUpperCase();
      const adPayment = (ad.paymentStatus || '').toUpperCase();
      const adCat = (ad.category || '').toLowerCase();

      const statusMatch =
        statusFilter === 'ALL' ||
        (statusFilter === 'ACTIVE' && adStatus === 'ACTIVE') ||
        (statusFilter === 'PENDING' && adStatus !== 'ACTIVE');

      const paymentMatch =
        paymentFilter === 'ALL' ||
        (paymentFilter === 'PAID' && adPayment === 'PAID') ||
        (paymentFilter === 'UNPAID' && adPayment !== 'PAID');

      const categoryMatch = categoryFilter === 'ALL' || adCat === categoryFilter;

      return titleMatch && statusMatch && paymentMatch && categoryMatch;
    });
  }, [ads, searchQuery, statusFilter, paymentFilter, categoryFilter]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setPaymentFilter('ALL');
    setCategoryFilter('ALL');
  };

  const handleActivateAndPaid = async (e, adId) => {
    e.stopPropagation();
    setActionLoadingId(adId);
    try {
      const adRef = doc(db, 'ads', adId);
      await updateDoc(adRef, {
        status: 'ACTIVE',
        paymentStatus: 'PAID',
        paidAt: serverTimestamp(),
      });
      setAds((prev) =>
        prev.map((ad) =>
          ad.id === adId ? { ...ad, status: 'ACTIVE', paymentStatus: 'PAID' } : ad
        )
      );
    } catch (err) {
      console.error('Error activating/marking paid:', err);
      alert('Update failed: ' + (err.message || err.code));
    } finally {
      setActionLoadingId('');
    }
  };

  const handleDeleteAd = async (e, adId) => {
    e.stopPropagation();
    if (!window.confirm('ఈ యాడ్‌ను శాశ్వతంగా డిలీట్ చేయాలా?')) return;
    setActionLoadingId(adId);
    try {
      await deleteDoc(doc(db, 'ads', adId));
      setAds((prev) => prev.filter((ad) => ad.id !== adId));
    } catch (err) {
      console.error('Error deleting ad:', err);
      alert('Delete failed: ' + (err.message || err.code));
    } finally {
      setActionLoadingId('');
    }
  };

  const handleOpenAd = (adId) => {
    navigate(`/ad/${adId}`);
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    statusFilter !== 'ALL' ||
    paymentFilter !== 'ALL' ||
    categoryFilter !== 'ALL';

  return (
    <div className="min-h-screen bg-stone-50 p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between bg-white p-4 rounded-xl shadow-sm border border-stone-200">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="p-2 hover:bg-stone-100 rounded-lg cursor-pointer transition"
            >
              <ArrowLeft size={20} />
            </button>
            <div>
              <h1 className="text-xl font-bold text-stone-900 flex items-center gap-2">
                <ShieldAlert className="text-stone-800" /> ALX Bharat Admin Panel
              </h1>
              <p className="text-xs text-stone-500">Manage listings, Active/Paid status, and deletions</p>
            </div>
          </div>
          <div className="bg-stone-100 text-stone-800 px-3 py-1.5 rounded-lg text-xs font-semibold">
            Showing: {filteredAds.length} / {ads.length}
          </div>
        </div>

        {/* Filters Bar */}
        <div className="bg-white p-4 rounded-xl shadow-sm border border-stone-200 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                placeholder="Search ad title..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border border-stone-300 rounded-lg text-xs sm:text-sm outline-none focus:border-stone-700 bg-stone-50/50 focus:bg-white"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 border border-stone-300 rounded-lg text-xs sm:text-sm outline-none focus:border-stone-700 bg-white text-stone-800"
            >
              <option value="ALL">Status: All</option>
              <option value="PENDING">Status: Pending / Inactive</option>
              <option value="ACTIVE">Status: Active</option>
            </select>

            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="w-full px-3 py-2 border border-stone-300 rounded-lg text-xs sm:text-sm outline-none focus:border-stone-700 bg-white text-stone-800"
            >
              <option value="ALL">Payment: All</option>
              <option value="UNPAID">Payment: Unpaid</option>
              <option value="PAID">Payment: Paid</option>
            </select>

            <div className="flex items-center gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="flex-1 px-3 py-2 border border-stone-300 rounded-lg text-xs sm:text-sm outline-none focus:border-stone-700 bg-white text-stone-800"
              >
                <option value="ALL">Category: All</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat.toUpperCase()}
                  </option>
                ))}
              </select>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-3 py-2 border border-stone-300 text-stone-700 hover:bg-stone-100 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                  title="Reset Filters"
                >
                  <RotateCcw size={14} />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-md text-red-700 text-sm">
            {error}
          </div>
        )}

        {/* Content */}
        <div className="bg-white rounded-xl shadow-sm border border-stone-200 overflow-hidden">
          <div className="p-4 border-b border-stone-200 font-bold text-sm text-stone-800">
            All Advertisements
          </div>

          {loading ? (
            <div className="flex justify-center items-center py-16 text-stone-400 gap-2">
              <Loader2 className="animate-spin text-stone-700" size={24} />
              <span className="text-sm">Loading admin dashboard...</span>
            </div>
          ) : filteredAds.length === 0 ? (
            <div className="text-center py-16 text-stone-400 text-sm space-y-2">
              <p>No advertisements match the selected filters.</p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-3 py-1.5 bg-stone-800 text-white rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Clear Filters
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-stone-50 text-stone-600 border-b border-stone-200">
                    <th className="p-3">Title</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Price</th>
                    <th className="p-3">Ad Status</th>
                    <th className="p-3">Payment</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filteredAds.map((ad) => {
                    const isActive = ad.status === 'ACTIVE';
                    const isPaid = ad.paymentStatus === 'PAID';
                    const isBusy = actionLoadingId === ad.id;

                    return (
                      <tr
                        key={ad.id}
                        onClick={() => handleOpenAd(ad.id)}
                        className="hover:bg-stone-50 transition cursor-pointer"
                      >
                        <td className="p-3 font-semibold text-stone-800 flex items-center gap-2">
                          {ad.imageUrls?.[0] || ad.imageUrl || ad.image ? (
                            <img
                              src={ad.imageUrls?.[0] || ad.imageUrl || ad.image}
                              alt=""
                              className="w-9 h-9 object-cover rounded-lg border border-stone-200"
                            />
                          ) : (
                            <div className="w-9 h-9 bg-stone-100 rounded-lg flex items-center justify-center text-stone-400">
                              <Store size={16} />
                            </div>
                          )}
                          <span className="line-clamp-1 underline decoration-stone-300 underline-offset-2">
                            {ad.title || 'Untitled Ad'}
                          </span>
                        </td>
                        <td className="p-3 text-stone-600 uppercase font-medium">
                          {ad.category || 'General'}
                        </td>
                        <td className="p-3 font-bold text-stone-900">₹{ad.price || 0}</td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-1 rounded-full text-[10px] font-bold ${
                              isActive
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {ad.status || 'PENDING'}
                          </span>
                        </td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-1 rounded-full text-[10px] font-bold ${
                              isPaid
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {ad.paymentStatus || 'UNPAID'}
                          </span>
                        </td>
                        <td className="p-3 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenAd(ad.id);
                            }}
                            className="px-2.5 py-1 bg-stone-700 text-white rounded-lg font-semibold hover:bg-stone-800 transition cursor-pointer inline-flex items-center gap-1"
                            title="Open Ad"
                          >
                            <ExternalLink size={13} />
                            <span>Open</span>
                          </button>

                          {(!isActive || !isPaid) && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={(e) => handleActivateAndPaid(e, ad.id)}
                              className="px-3 py-1 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 disabled:opacity-50 transition cursor-pointer inline-flex items-center gap-1"
                              title="Set Active & Paid"
                            >
                              <CheckCircle size={13} />
                              <span>Active & Paid</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={(e) => handleDeleteAd(e, ad.id)}
                            className="px-3 py-1 bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 disabled:opacity-50 transition cursor-pointer inline-flex items-center gap-1"
                            title="Delete Ad"
                          >
                            <Trash2 size={13} />
                            <span>Delete</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>
    </div>
  );
};

export default Admin;
