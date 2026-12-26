import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { db, auth } from '../utils/firebase';
import { collection, addDoc, doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import {
  Loader2,
  ArrowLeft,
  ChevronRight,
  Image as ImageIcon,
  X,
  MapPin,
  Car,
  Home,
  Smartphone,
  Briefcase,
  Bike,
  Tv,
  Armchair,
  Shirt,
} from 'lucide-react';

import locationData from '../utils/location.json';

import * as nsfwjs from 'nsfwjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import * as tf from '@tensorflow/tfjs';

import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

const DefaultIcon = L.icon({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconAnchor: [12, 41],
});
L.Marker.prototype.options.icon = DefaultIcon;

let cachedNsfwModel = null;
let cachedCocoModel = null;

const loadNsfwModel = async () => {
  if (cachedNsfwModel) return cachedNsfwModel;
  try {
    await tf.ready();
    cachedNsfwModel = await nsfwjs.load();
    return cachedNsfwModel;
  } catch (err) {
    console.error('NSFW Model failed to load:', err);
    return null;
  }
};

const loadCocoModel = async () => {
  if (cachedCocoModel) return cachedCocoModel;
  try {
    await tf.ready();
    cachedCocoModel = await cocoSsd.load();
    return cachedCocoModel;
  } catch (err) {
    console.error('COCO-SSD Model failed to load:', err);
    return null;
  }
};

const normalizeText = (str = '') =>
  String(str)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(district|division|mandal|municipality|city|town)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const matchStateAndCity = (rawState, rawCity, locMap) => {
  const states = Object.keys(locMap || {});
  const normState = normalizeText(rawState);

  let matchedState = states.find((s) => normalizeText(s) === normState);
  if (!matchedState && normState) {
    matchedState = states.find(
      (s) => normalizeText(s).includes(normState) || normState.includes(normalizeText(s))
    );
  }

  if (!matchedState) {
    return null;
  }

  const cities = locMap[matchedState] || [];
  const normCity = normalizeText(rawCity);

  let matchedCity = cities.find((c) => normalizeText(c) === normCity);
  if (!matchedCity && normCity) {
    matchedCity = cities.find(
      (c) => normalizeText(c).includes(normCity) || normCity.includes(normalizeText(c))
    );
  }

  if (!matchedCity) {
    matchedCity = cities[0] || '';
  }

  return { state: matchedState, city: matchedCity };
};

function MapRecenter({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    if (typeof lat === 'number' && typeof lng === 'number') {
      map.setView([lat, lng], 13, { animate: true });
    }
  }, [lat, lng, map]);
  return null;
}

const ALLOWED_DETAIL_KEYS = new Set([
  'brand',
  'model',
  'fuel',
  'transmission',
  'condition',
  'propertyType',
  'furnishing',
  'year',
  'kmDriven',
  'bedrooms',
  'bathrooms',
  'areaSqft',
]);

const sanitizeDetailsForFirestore = (rawDetails = {}) => {
  const clean = {};
  if (!rawDetails || typeof rawDetails !== 'object') return clean;

  Object.entries(rawDetails).forEach(([key, val]) => {
    if (!ALLOWED_DETAIL_KEYS.has(key)) return;
    if (val === undefined || val === null || val === '') return;

    if (key === 'year' || key === 'bedrooms' || key === 'bathrooms') {
      const num = Number(val);
      if (!Number.isNaN(num) && Number.isInteger(num)) {
        clean[key] = num;
      } else if (typeof val === 'string' && val.trim()) {
        clean[key] = val.trim();
      }
      return;
    }

    if (key === 'kmDriven' || key === 'areaSqft') {
      const num = Number(val);
      if (!Number.isNaN(num)) {
        clean[key] = num;
      } else if (typeof val === 'string' && val.trim()) {
        clean[key] = val.trim();
      }
      return;
    }

    if (typeof val === 'string' && val.trim()) {
      clean[key] = val.trim();
    }
  });

  return clean;
};

const CATEGORY_CONFIG = {
  cars: {
    name: 'Cars',
    icon: Car,
    iconBg: 'bg-red-50 text-red-600',
    fields: [
      { id: 'brand', label: 'Brand', type: 'select', options: ['Maruti Suzuki', 'Hyundai', 'Tata', 'Mahindra', 'Honda', 'Toyota', 'Other'] },
      { id: 'year', label: 'Year', type: 'number', placeholder: 'e.g. 2021' },
      { id: 'fuel', label: 'Fuel', type: 'select', options: ['CNG & Hybrids', 'Diesel', 'Electric', 'LPG', 'Petrol'] },
      { id: 'transmission', label: 'Transmission', type: 'select', options: ['Automatic', 'Manual'] },
      { id: 'kmDriven', label: 'KM driven', type: 'number', placeholder: 'e.g. 45000' },
      { id: 'condition', label: 'Condition', type: 'select', options: ['1st Owner', '2nd Owner', '3rd Owner', '4th+ Owner'] },
    ],
  },
  properties: {
    name: 'Properties',
    icon: Home,
    iconBg: 'bg-amber-50 text-amber-700',
    fields: [
      { id: 'propertyType', label: 'Property Type', type: 'select', options: ['Apartments', 'Independent Houses', 'Luxury Villas', 'Lands & Plots', 'Shops & Offices'] },
      { id: 'bedrooms', label: 'Bedrooms / BHK', type: 'select', options: ['1', '2', '3', '4', '5'] },
      { id: 'bathrooms', label: 'Bathrooms', type: 'select', options: ['1', '2', '3', '4'] },
      { id: 'furnishing', label: 'Furnishing', type: 'select', options: ['Furnished', 'Semi-Furnished', 'Unfurnished'] },
      { id: 'areaSqft', label: 'Area (sqft)', type: 'number', placeholder: 'e.g. 1200' },
    ],
  },
  mobiles: {
    name: 'Mobiles',
    icon: Smartphone,
    iconBg: 'bg-purple-50 text-purple-700',
    fields: [
      { id: 'brand', label: 'Brand', type: 'select', options: ['iPhone', 'Samsung', 'Mi / Xiaomi', 'Realme', 'Vivo', 'Oppo', 'OnePlus', 'Other'] },
      { id: 'model', label: 'Model', type: 'text', placeholder: 'e.g. Galaxy S23' },
      { id: 'condition', label: 'Condition', type: 'select', options: ['Like New', 'Good', 'Fair'] },
    ],
  },
  jobs: {
    name: 'Jobs',
    icon: Briefcase,
    iconBg: 'bg-orange-50 text-amber-800',
    fields: [
      { id: 'model', label: 'Role / Job Type', type: 'select', options: ['Full-time', 'Part-time', 'Contract', 'Work from Home'] },
      { id: 'condition', label: 'Experience Level', type: 'select', options: ['Fresher', '1-3 Years', '3+ Years'] },
    ],
  },
  bikes: {
    name: 'Bikes',
    icon: Bike,
    iconBg: 'bg-blue-50 text-blue-700',
    fields: [
      { id: 'brand', label: 'Brand', type: 'select', options: ['Hero', 'Honda', 'Royal Enfield', 'Bajaj', 'TVS', 'Yamaha', 'Suzuki', 'Other'] },
      { id: 'year', label: 'Year', type: 'number', placeholder: 'e.g. 2020' },
      { id: 'fuel', label: 'Fuel', type: 'select', options: ['Petrol', 'Electric'] },
      { id: 'kmDriven', label: 'KM driven', type: 'number', placeholder: 'e.g. 25000' },
      { id: 'condition', label: 'Condition', type: 'select', options: ['1st Owner', '2nd Owner', '3rd Owner'] },
    ],
  },
  electronics: {
    name: 'Electronics & Appliances',
    icon: Tv,
    iconBg: 'bg-slate-100 text-slate-700',
    fields: [
      { id: 'brand', label: 'Brand / Type', type: 'select', options: ['TVs', 'Computers & Laptops', 'Cameras & Lenses', 'Printers', 'Fridges', 'AC', 'Washing Machine', 'Other'] },
      { id: 'condition', label: 'Condition', type: 'select', options: ['Like New', 'Good', 'Fair'] },
    ],
  },
  furniture: {
    name: 'Furniture',
    icon: Armchair,
    iconBg: 'bg-yellow-50 text-amber-700',
    fields: [
      { id: 'furnishing', label: 'Type', type: 'select', options: ['Sofa & Dining', 'Beds & Wardrobes', 'Home Decor & Garden', 'Kids Furniture', 'Other Household Items'] },
      { id: 'condition', label: 'Condition', type: 'select', options: ['Like New', 'Good', 'Fair'] },
    ],
  },
  fashion: {
    name: 'Fashion',
    icon: Shirt,
    iconBg: 'bg-sky-50 text-sky-700',
    fields: [
      { id: 'model', label: 'Type', type: 'select', options: ['Men Clothes', 'Women Clothes', 'Watches', 'Footwear', 'Accessories'] },
      { id: 'condition', label: 'Condition', type: 'select', options: ['New', 'Like New', 'Good'] },
    ],
  },
};

const PostAd = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditMode = Boolean(id);

  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [step, setStep] = useState(1);

  const statesList = Object.keys(locationData || {}).sort((a, b) => a.localeCompare(b));
  const defaultState = statesList.length > 0 ? statesList[0] : '';

  const initialCities = defaultState && locationData[defaultState]
    ? [...locationData[defaultState]].sort((a, b) => a.localeCompare(b))
    : [];
  const defaultCity = initialCities.length > 0 ? initialCities[0] : '';

  const [formData, setFormData] = useState({
    category: 'cars',
    title: '',
    description: '',
    price: '',
    state: defaultState,
    city: defaultCity,
    location: defaultCity ? `${defaultCity}, ${defaultState}` : defaultState,
    imageUrl: '',
    latitude: 16.441,
    longitude: 80.9927,
    details: {},
  });

  const [imageItems, setImageItems] = useState([]);
  const [mapPosition, setMapPosition] = useState({ lat: 16.441, lng: 80.9927 });

  const syncMapToCityState = async (cityName, stateName) => {
    const queryLabel = [cityName, stateName, 'India'].filter(Boolean).join(', ');
    if (!queryLabel) return;
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(queryLabel)}`
      );
      const results = await res.json();
      if (Array.isArray(results) && results.length > 0) {
        const lat = parseFloat(results[0].lat);
        const lng = parseFloat(results[0].lon);
        if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
          setMapPosition({ lat, lng });
          setFormData((prev) => ({
            ...prev,
            latitude: lat,
            longitude: lng,
          }));
        }
      }
    } catch (err) {
      console.warn('Forward geocoding failed:', err);
    }
  };

  useEffect(() => {
    if (!id) return;

    const fetchAdData = async () => {
      setFetching(true);
      try {
        const docRef = doc(db, 'ads', id);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          const img = data.imageUrl || data.image || '';
          const fetchedState = data.state || defaultState;
          const fetchedCity = data.city || defaultCity;

          setFormData({
            category: data.category || 'cars',
            title: data.title || '',
            description: data.description || '',
            price: data.price || '',
            state: fetchedState,
            city: fetchedCity,
            location: data.location || `${fetchedCity}, ${fetchedState}`,
            imageUrl: img,
            latitude: data.latitude || 16.441,
            longitude: data.longitude || 80.9927,
            details: data.details || {},
          });

          if (data.latitude && data.longitude) {
            setMapPosition({ lat: data.latitude, lng: data.longitude });
          }

          let existingImages = [];
          if (Array.isArray(data.images) && data.images.length > 0) {
            existingImages = data.images.map((url) => ({ file: null, preview: url, url }));
          } else if (img) {
            existingImages = [{ file: null, preview: img, url: img }];
          }
          setImageItems(existingImages);
          setStep(3);
        } else {
          alert('Ad not found.');
          navigate('/');
        }
      } catch (error) {
        console.error('Error fetching ad for edit:', error);
      } finally {
        setFetching(false);
      }
    };

    fetchAdData();
  }, [id, navigate, defaultState, defaultCity]);

  const handleCategorySelect = (catKey) => {
    setFormData((prev) => ({ ...prev, category: catKey, details: {} }));
    setStep(2);
  };

  const handleDetailChange = (fieldId, value) => {
    setFormData((prev) => ({
      ...prev,
      details: { ...prev.details, [fieldId]: value },
    }));
  };

  const handleMainChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleImageChange = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setLoading(true);

    const nsfwModel = await loadNsfwModel();
    const cocoModel = await loadCocoModel();

    const PROHIBITED_OBJECTS = ['knife', 'scissors'];
    const validItems = [];

    for (const file of files) {
      const previewUrl = URL.createObjectURL(file);

      const scanResult = await new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = previewUrl;

        img.onload = async () => {
          let isUnsafe = false;
          let reason = '';

          try {
            const canvas = document.createElement('canvas');
            canvas.width = img.width || 300;
            canvas.height = img.height || 300;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

            if (nsfwModel) {
              const predictions = await nsfwModel.classify(canvas);
              const pornScore = predictions.find((p) => p.className === 'Porn')?.probability || 0;
              const hentaiScore = predictions.find((p) => p.className === 'Hentai')?.probability || 0;
              const sexyScore = predictions.find((p) => p.className === 'Sexy')?.probability || 0;

              if (sexyScore > 0.05 || pornScore > 0.05 || hentaiScore > 0.05) {
                isUnsafe = true;
                reason = 'Inappropriate or adult content detected';
              }
            }

            if (!isUnsafe && cocoModel) {
              const objects = await cocoModel.detect(canvas);
              const hasWeapon = objects.some(
                (obj) => PROHIBITED_OBJECTS.includes(obj.class.toLowerCase()) && obj.score > 0.3
              );
              if (hasWeapon) {
                isUnsafe = true;
                reason = 'Prohibited or sharp items detected';
              }
            }
          } catch (err) {
            console.error('Scan processing error:', err);
          }

          resolve({ isUnsafe, reason });
        };

        img.onerror = () => resolve({ isUnsafe: false, reason: '' });
      });

      if (scanResult.isUnsafe) {
        alert(`"${file.name}" rejected: ${scanResult.reason}`);
        URL.revokeObjectURL(previewUrl);
      } else {
        validItems.push({
          file,
          preview: previewUrl,
          url: null,
        });
      }
    }

    if (validItems.length > 0) {
      setImageItems((prev) => [...prev, ...validItems]);
    }

    setLoading(false);
  };

  const removeImage = (index) => {
    setImageItems((prev) => prev.filter((_, i) => i !== index));
  };

  function LocationMarker() {
    useMapEvents({
      click(e) {
        if (isEditMode) return;
        const { lat, lng } = e.latlng;
        setMapPosition({ lat, lng });
        setFormData((prev) => ({
          ...prev,
          latitude: lat,
          longitude: lng,
          location: `${prev.city ? `${prev.city}, ` : ''}${prev.state}`,
        }));
      },
    });
    return mapPosition === null ? null : <Marker position={[mapPosition.lat, mapPosition.lng]} />;
  }

  const handleDetectLocation = () => {
    if (isEditMode) return;

    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }

    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;

        setMapPosition({ lat: latitude, lng: longitude });

        let nextState = formData.state;
        let nextCity = formData.city;
        let formattedLabel = nextCity ? `${nextCity}, ${nextState}` : nextState;

        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=12`
          );
          const data = await res.json();

          if (data && data.address) {
            const rawCity =
              data.address.city ||
              data.address.town ||
              data.address.village ||
              data.address.county ||
              data.address.suburb ||
              '';
            const rawState = data.address.state || '';

            const matched = matchStateAndCity(rawState, rawCity, locationData);
            if (matched) {
              nextState = matched.state;
              nextCity = matched.city;
              formattedLabel = nextCity ? `${nextCity}, ${nextState}` : nextState;
            } else if (rawCity || rawState) {
              formattedLabel = [rawCity, rawState].filter(Boolean).join(', ');
            }
          }
        } catch (err) {
          console.warn('Reverse geocoding lookup failed:', err);
        }

        setFormData((prev) => ({
          ...prev,
          latitude,
          longitude,
          state: nextState,
          city: nextCity,
          location: formattedLabel,
        }));

        setLoading(false);
        alert(`Location detected: ${formattedLabel}`);
      },
      (error) => {
        console.warn('GPS Error:', error.message);
        setLoading(false);
        alert('GPS connection failed. Please enable location or choose from dropdowns.');
      },
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 0,
      }
    );
  };

  const uploadImagesToCloudinary = async () => {
    const uploadedUrls = [];
    const cloudName = 'qls9ufi5';
    const uploadPreset = 'asf9scfw';

    for (const item of imageItems) {
      if (item.url) {
        uploadedUrls.push(item.url);
      } else if (item.file) {
        const data = new FormData();
        data.append('file', item.file);
        data.append('upload_preset', uploadPreset);

        const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
          method: 'POST',
          body: data,
        });

        if (!res.ok) {
          throw new Error('Cloudinary image upload failed');
        }

        const fileData = await res.json();
        uploadedUrls.push(fileData.secure_url);
      }
    }
    return uploadedUrls;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const activeUser = auth.currentUser;
    if (!activeUser) {
      alert('Please log in first.');
      navigate('/login');
      return;
    }

    if (imageItems.length === 0) {
      alert('Please upload at least one photo.');
      return;
    }

    const numericPrice = Number(formData.price);
    if (Number.isNaN(numericPrice) || numericPrice <= 0) {
      alert('Please enter a valid price greater than 0.');
      return;
    }

    setLoading(true);
    try {
      const uploadedImageUrls = await uploadImagesToCloudinary();
      const mainImage = uploadedImageUrls[0] || '';

      if (isEditMode) {
        const docRef = doc(db, 'ads', id);
        await updateDoc(docRef, {
          price: numericPrice,
          imageUrl: mainImage,
          image: mainImage,
          images: uploadedImageUrls,
          updatedAt: serverTimestamp(),
        });
        alert('Price and photos updated successfully.');
        navigate(`/item/${id}`);
        return;
      }

      const cleanDetails = sanitizeDetailsForFirestore(formData.details);
      const cleanTitle = String(formData.title || '').trim();
      const cleanDescription = String(formData.description || '').trim();
      const cleanState = String(formData.state || '').trim();
      const cleanCity = String(formData.city || '').trim();
      const cleanLocation = String(formData.location || (cleanCity ? `${cleanCity}, ${cleanState}` : cleanState)).trim();
      const cleanSellerName = String(activeUser.displayName || '').trim();

      const adPayload = {
        userId: activeUser.uid,
        category: String(formData.category || 'cars').trim(),
        title: cleanTitle,
        description: cleanDescription,
        price: numericPrice,
        state: cleanState,
        city: cleanCity,
        location: cleanLocation,
        imageUrl: mainImage,
        image: mainImage,
        images: uploadedImageUrls.slice(0, 10),
        latitude: Number(formData.latitude),
        longitude: Number(formData.longitude),
        ...(Object.keys(cleanDetails).length > 0 ? { details: cleanDetails } : {}),
        ...(cleanSellerName ? { sellerName: cleanSellerName } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        status: 'PENDING_PAYMENT',
        paymentStatus: 'UNPAID',
      };

      const docRef = await addDoc(collection(db, 'ads'), adPayload);
      navigate(`/payment?adId=${docRef.id}`, { state: { adId: docRef.id } });
    } catch (error) {
      console.error('Error submitting ad:', error);
      alert(`Failed to submit ad: ${error?.code || ''} ${error?.message || 'Please check your network connection.'}`);
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-white">
        <Loader2 className="animate-spin text-blue-900" size={40} />
        <p className="mt-2 font-bold text-gray-600">Loading Details...</p>
      </div>
    );
  }

  const currentCategoryConfig = CATEGORY_CONFIG[formData.category] || CATEGORY_CONFIG.cars;
  const rawCities = locationData[formData.state] || [];
  const currentCities = [...rawCities].sort((a, b) => a.localeCompare(b));

  return (
    <div className="max-w-xl mx-auto bg-white min-h-screen pb-24">
      <div className="flex items-center gap-3 px-4 py-3.5 border-b border-gray-200 bg-white sticky top-0 z-10">
        <button
          type="button"
          onClick={() => {
            if (step > 1 && !isEditMode) setStep(step - 1);
            else navigate(-1);
          }}
          className="p-1 hover:bg-gray-100 rounded-full cursor-pointer text-gray-800"
        >
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-lg font-bold text-gray-900">
          {isEditMode
            ? 'Edit Price & Photos'
            : step === 1
            ? 'Categories'
            : step === 2
            ? 'Include Some Details'
            : 'Ad Details & Photos'}
        </h1>
      </div>

      {step === 1 && !isEditMode && (
        <div className="grid grid-cols-2 border-b border-gray-200 bg-white">
          {Object.keys(CATEGORY_CONFIG).map((key, index) => {
            const catItem = CATEGORY_CONFIG[key];
            const IconComponent = catItem.icon;
            const isLeftColumn = index % 2 === 0;

            return (
              <div
                key={key}
                onClick={() => handleCategorySelect(key)}
                className={`flex flex-col items-center justify-center text-center px-3 py-7 border-b border-gray-200 ${
                  isLeftColumn ? 'border-r border-gray-200' : ''
                } hover:bg-blue-50/40 active:bg-blue-50 cursor-pointer transition select-none`}
              >
                <div
                  className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-3 shadow-xs ${catItem.iconBg}`}
                >
                  <IconComponent size={28} strokeWidth={2} />
                </div>
                <span className="font-semibold text-gray-800 text-sm leading-snug">
                  {catItem.name}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {step === 2 && !isEditMode && (
        <div className="p-4 space-y-5">
          <div className="bg-yellow-50 border-l-4 border-yellow-400 p-3 text-xs font-bold text-yellow-800 flex justify-between items-center">
            <span>Selected Category: {currentCategoryConfig.name}</span>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="text-blue-900 underline font-extrabold"
            >
              Change
            </button>
          </div>

          {currentCategoryConfig.fields.map((field) => (
            <div key={field.id} className="space-y-1">
              <label className="block text-xs font-black text-gray-700 uppercase">{field.label}</label>

              {field.type === 'select' && (
                <select
                  value={formData.details[field.id] || ''}
                  onChange={(e) => handleDetailChange(field.id, e.target.value)}
                  className="w-full border-b border-gray-300 py-3 text-sm bg-transparent focus:outline-none focus:border-blue-900 rounded-none"
                >
                  <option value="">-- Select {field.label} --</option>
                  {field.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              )}

              {field.type === 'text' && (
                <input
                  type="text"
                  placeholder={field.placeholder || ''}
                  value={formData.details[field.id] || ''}
                  onChange={(e) => handleDetailChange(field.id, e.target.value)}
                  className="w-full border-b border-gray-300 py-3 text-sm focus:outline-none focus:border-blue-900 bg-transparent rounded-none"
                />
              )}

              {field.type === 'number' && (
                <input
                  type="number"
                  placeholder={field.placeholder || ''}
                  value={formData.details[field.id] || ''}
                  onChange={(e) => handleDetailChange(field.id, e.target.value)}
                  className="w-full border-b border-gray-300 py-3 text-sm focus:outline-none focus:border-blue-900 bg-transparent rounded-none"
                />
              )}
            </div>
          ))}

          <button
            type="button"
            onClick={() => setStep(3)}
            className="w-full bg-blue-900 text-white py-4 rounded-lg font-black text-base flex items-center justify-center gap-2 hover:bg-blue-950 transition mt-6"
          >
            NEXT <ChevronRight size={20} />
          </button>
        </div>
      )}

      {step === 3 && (
        <form onSubmit={handleSubmit} className="p-4 space-y-5">
          <div className="space-y-1">
            <label className="block text-xs font-black text-gray-700 uppercase">Ad Title</label>
            <input
              type="text"
              name="title"
              value={formData.title}
              onChange={handleMainChange}
              disabled={isEditMode}
              required
              placeholder="Mention key features (e.g. brand, model, age)"
              className="w-full border-b border-gray-300 py-3 text-sm focus:outline-none focus:border-blue-900 bg-transparent rounded-none disabled:text-gray-500 disabled:bg-gray-50"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-black text-gray-700 uppercase">Description</label>
            <textarea
              name="description"
              rows="4"
              value={formData.description}
              onChange={handleMainChange}
              disabled={isEditMode}
              required
              placeholder="Include condition, features and reasons for selling"
              className="w-full border-b border-gray-300 py-3 text-sm focus:outline-none focus:border-blue-900 bg-transparent rounded-none resize-none disabled:text-gray-500 disabled:bg-gray-50"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-black text-gray-700 uppercase">Price (₹)</label>
            <input
              type="number"
              name="price"
              value={formData.price}
              onChange={handleMainChange}
              required
              placeholder="Enter price..."
              className="w-full border-b-2 border-blue-900 py-3 text-sm font-bold text-gray-900 focus:outline-none bg-transparent rounded-none"
            />
          </div>

          {!isEditMode && (
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="block text-xs font-black text-gray-700 uppercase">Location / Map Pin</label>
                <button
                  type="button"
                  onClick={handleDetectLocation}
                  disabled={loading}
                  className="text-xs font-extrabold text-blue-900 flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <MapPin size={14} /> Detect Current GPS
                </button>
              </div>

              <div className="flex gap-3 mb-2">
                <select
                  value={formData.state}
                  onChange={(e) => {
                    const selectedState = e.target.value;
                    const cities = locationData[selectedState]
                      ? [...locationData[selectedState]].sort((a, b) => a.localeCompare(b))
                      : [];
                    const firstCity = cities.length > 0 ? cities[0] : '';

                    setFormData((prev) => ({
                      ...prev,
                      state: selectedState,
                      city: firstCity,
                      location: firstCity ? `${firstCity}, ${selectedState}` : selectedState,
                    }));
                    syncMapToCityState(firstCity, selectedState);
                  }}
                  className="w-1/2 border-b border-gray-300 py-3 text-sm bg-transparent focus:outline-none focus:border-blue-900 rounded-none font-medium"
                >
                  {statesList.map((stateName) => (
                    <option key={stateName} value={stateName}>
                      {stateName}
                    </option>
                  ))}
                </select>

                <select
                  value={formData.city}
                  onChange={(e) => {
                    const selectedCity = e.target.value;
                    setFormData((prev) => ({
                      ...prev,
                      city: selectedCity,
                      location: `${selectedCity}, ${prev.state}`,
                    }));
                    syncMapToCityState(selectedCity, formData.state);
                  }}
                  className="w-1/2 border-b border-gray-300 py-3 text-sm bg-transparent focus:outline-none focus:border-blue-900 rounded-none font-medium"
                >
                  {currentCities.map((cityName) => (
                    <option key={cityName} value={cityName}>
                      {cityName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="h-56 w-full rounded-xl overflow-hidden border border-gray-300 shadow-sm relative z-0 mt-2">
                <MapContainer
                  center={[mapPosition.lat, mapPosition.lng]}
                  zoom={13}
                  scrollWheelZoom={false}
                  style={{ height: '100%', width: '100%' }}
                >
                  <TileLayer
                    attribution="&copy; OpenStreetMap contributors"
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <MapRecenter lat={mapPosition.lat} lng={mapPosition.lng} />
                  <LocationMarker />
                </MapContainer>
              </div>
              <p className="text-[11px] text-gray-500 pt-1">
                Selected Location: <span className="font-bold text-gray-800">{formData.location}</span>
              </p>
            </div>
          )}

          <div className="space-y-2 pt-2">
            <label className="block text-xs font-black text-gray-700 uppercase">Upload Photos from Gallery</label>
            <div className="border-2 border-dashed border-gray-300 rounded-xl p-4 text-center hover:border-blue-900 transition bg-gray-50/50">
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleImageChange}
                className="hidden"
                id="gallery-upload"
              />
              <label htmlFor="gallery-upload" className="cursor-pointer flex flex-col items-center gap-2">
                <ImageIcon size={32} className="text-blue-900" />
                <span className="text-xs font-bold text-gray-700">Click here to select photos from gallery</span>
                <span className="text-[10px] text-gray-400">You can select multiple photos</span>
              </label>
            </div>

            {imageItems.length > 0 && (
              <div className="flex flex-wrap gap-3 mt-3">
                {imageItems.map((item, index) => (
                  <div key={index} className="relative w-20 h-20 border rounded-lg overflow-hidden shadow-sm bg-gray-100">
                    <img src={item.preview} alt={`Preview ${index}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeImage(index)}
                      className="absolute top-1 right-1 bg-red-600 text-white rounded-full p-0.5 hover:bg-red-700 transition"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex gap-3 pt-4">
            {!isEditMode && (
              <button
                type="button"
                onClick={() => setStep(2)}
                className="w-1/3 bg-gray-200 text-gray-800 py-4 rounded-lg font-black text-base hover:bg-gray-300 transition"
              >
                BACK
              </button>
            )}
            <button
              type="submit"
              disabled={loading}
              className={`${isEditMode ? 'w-full' : 'w-2/3'} bg-blue-900 text-white py-4 rounded-lg font-black text-base flex items-center justify-center gap-2 hover:bg-blue-950 transition`}
            >
              {loading ? (
                <>
                  <Loader2 className="animate-spin" size={20} />
                  <span>Processing...</span>
                </>
              ) : isEditMode ? (
                'SAVE CHANGES'
              ) : (
                'POST NOW'
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default PostAd;
