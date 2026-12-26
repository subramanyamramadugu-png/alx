import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { db, auth } from '../utils/firebase';
import { collection, addDoc, doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { Loader2, ArrowLeft, ChevronRight, Image as ImageIcon, X, MapPin } from 'lucide-react';

import locationData from '../utils/location.json';

import * as nsfwjs from 'nsfwjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import * as tf from '@tensorflow/tfjs';

import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconAnchor: [12, 41]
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
    console.error("NSFW Model failed to load:", err);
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
    console.error("COCO-SSD Model failed to load:", err);
    return null;
  }
};

const CATEGORY_CONFIG = {
  cars: {
    name: "Cars",
    fields: [
      { id: "brand", label: "Brand", type: "select", options: ["Maruti Suzuki", "Hyundai", "Tata", "Mahindra", "Honda", "Toyota", "Other"] },
      { id: "year", label: "Year", type: "number", placeholder: "e.g. 2021" },
      { id: "fuel", label: "Fuel", type: "select", options: ["CNG & Hybrids", "Diesel", "Electric", "LPG", "Petrol"] },
      { id: "transmission", label: "Transmission", type: "select", options: ["Automatic", "Manual"] },
      { id: "kmDriven", label: "KM driven", type: "number", placeholder: "e.g. 45000" },
      { id: "owners", label: "No. of Owners", type: "select", options: ["1st", "2nd", "3rd", "4th+"] }
    ]
  },
  properties: {
    name: "Properties",
    fields: [
      { id: "Postedfor",label: "Post for",type: "button_group", options: ["SALE","RENT"] },
      { id: "propertySubtype", label: "Type", type: "select", options: ["Apartments", "Independent Houses", "Luxury Villas", "Lands & Plots", "Shops & Offices"] },
      { id: "bhk", label: "BHK", type: "select", options: ["1", "2", "3", "4", "4+"] },
      { id: "bathrooms", label: "Bathrooms", type: "select", options: ["1", "2", "3", "4+"] },
      { id: "furnishing", label: "Furnishing", type: "select", options: ["Furnished", "Semi-Furnished", "Unfurnished"] },
      { id: "listedBy", label: "Listed by", type: "select", options: ["Owner", "Dealer", "Builder"] },
      { id: "superBuiltupArea", label: "Super Builtup area (sqft)", type: "number", placeholder: "e.g. 1200" },
      { id: "carParking", label: "Car Parking", type: "select", options: ["0", "1", "2", "3+"] },
      { id: "facing", label: "Facing", type: "select", options: ["East", "West", "North", "South", "North-East", "North-West", "South-East", "South-West"] }
    ]
  },
  mobiles: {
    name: "Mobiles",
    fields: [
      { id: "brand", label: "Brand", type: "select", options: ["iPhone", "Samsung", "Mi / Xiaomi", "Realme", "Vivo", "Oppo", "OnePlus", "Other"] }
    ]
  },
  bikes: {
    name: "Bikes",
    fields: [
      { id: "brand", label: "Brand", type: "select", options: ["Hero", "Honda", "Royal Enfield", "Bajaj", "TVS", "Yamaha", "Suzuki", "Other"] },
      { id: "year", label: "Year", type: "number", placeholder: "e.g. 2020" },
      { id: "fuel", label: "Fuel", type: "select", options: ["Petrol", "Electric"] },
      { id: "kmDriven", label: "KM driven", type: "number", placeholder: "e.g. 25000" },
      { id: "owners", label: "No. of Owners", type: "select", options: ["1st", "2nd", "3rd"] }
    ]
  },
  electronics: {
    name: "Electronics & Appliances",
    fields: [
      { id: "type", label: "Type", type: "select", options: ["TVs", "Computers & Laptops", "Cameras & Lenses", "Printers", "Fridges", "AC", "Washing Machine", "Other"] }
    ]
  },
  furniture: {
    name: "Furniture",
    fields: [
      { id: "type", label: "Type", type: "select", options: ["Sofa & Dining", "Beds & Wardrobes", "Home Decor & Garden", "Kids Furniture", "Other Household Items"] }
    ]
  },
  fashion: {
    name: "Fashion",
    fields: [
      { id: "fashionType", label: "Type", type: "select", options: ["Men Clothes", "Women Clothes", "Watches", "Footwear", "Accessories"] }
    ]
  },
  jobs: {
    name: "Jobs",
    fields: [
      { id: "jobType", label: "Job Type", type: "select", options: ["Full-time", "Part-time", "Contract", "Work from Home"] },
      { id: "salaryPeriod", label: "Salary Period", type: "select", options: ["Hourly", "Monthly", "Weekly", "Yearly"] },
      { id: "positionType", label: "Position Type", type: "select", options: ["Sales & Marketing", "Data Entry / Back Office", "Customer Support", "Delivery / Driver", "Teacher / Trainer"] }
    ]
  }
};

const PostAd = () => {
  const navigate = useNavigate();
  const { id } = useParams();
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
    latitude: 16.4410,
    longitude: 80.9927,
    details: {}
  });

  const [imageItems, setImageItems] = useState([]);
  const [mapPosition, setMapPosition] = useState({ lat: 16.4410, lng: 80.9927 });

  useEffect(() => {
    if (id) {
      const fetchAdData = async () => {
        setFetching(true);
        try {
          const docRef = doc(db, "ads", id);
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
              latitude: data.latitude || 16.4410,
              longitude: data.longitude || 80.9927,
              details: data.details || {}
            });
            if (data.latitude && data.longitude) {
              setMapPosition({ lat: data.latitude, lng: data.longitude });
            }

            let existingImages = [];
            if (Array.isArray(data.images) && data.images.length > 0) {
              existingImages = data.images.map(url => ({ file: null, preview: url, url: url }));
            } else if (img) {
              existingImages = [{ file: null, preview: img, url: img }];
            }
            setImageItems(existingImages);
            setStep(2);
          } else {
            alert("యాడ్ కనుగొనబడలేదు!");
            navigate('/');
          }
        } catch (error) {
          console.error("Error fetching ad for edit:", error);
        }
        setFetching(false);
      };
      fetchAdData();
    }
  }, [id, navigate, defaultState, defaultCity]);

  const handleCategorySelect = (catKey) => {
    setFormData({ ...formData, category: catKey, details: {} });
    setStep(2);
  };

  const handleDetailChange = (fieldId, value) => {
    setFormData({
      ...formData,
      details: { ...formData.details, [fieldId]: value }
    });
  };

  const handleMainChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleImageChange = async (e) => {
    const files = Array.from(e.target.files);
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
              const pornScore = predictions.find(p => p.className === 'Porn')?.probability || 0;
              const hentaiScore = predictions.find(p => p.className === 'Hentai')?.probability || 0;
              const sexyScore = predictions.find(p => p.className === 'Sexy')?.probability || 0;

              if (sexyScore > 0.05 || pornScore > 0.05 || hentaiScore > 0.05) {
                isUnsafe = true;
                reason = 'అనుచిత కంటెంట్ లేదా లోదుస్తులు/ఎక్స్‌పోజింగ్ ఫోటో (Adult/Sexy/Lingerie)';
              }
            }

            if (!isUnsafe && cocoModel) {
              const objects = await cocoModel.detect(canvas);
              const hasWeapon = objects.some(
                (obj) => PROHIBITED_OBJECTS.includes(obj.class.toLowerCase()) && obj.score > 0.30
              );
              if (hasWeapon) {
                isUnsafe = true;
                reason = 'ఆయుధాలు లేదా ప్రమాదకరమైన వస్తువులు (Dangerous Tools/Weapons)';
              }
            }
          } catch (err) {
            console.error("Scan processing error:", err);
          }

          resolve({ isUnsafe, reason });
        };

        img.onerror = () => resolve({ isUnsafe: false, reason: '' });
      });

      if (scanResult.isUnsafe) {
        alert(`"${file.name}" ఫోటో తిరస్కరించబడింది!\nకారణం: ${scanResult.reason}`);
        URL.revokeObjectURL(previewUrl);
      } else {
        validItems.push({
          file: file,
          preview: previewUrl,
          url: null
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
        const { lat, lng } = e.latlng;
        setMapPosition({ lat, lng });
        setFormData((prev) => ({
          ...prev,
          latitude: lat,
          longitude: lng,
          location: `GPS Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`
        }));
      },
    });
    return mapPosition === null ? null : <Marker position={[mapPosition.lat, mapPosition.lng]} />;
  }

  // CORS సమస్య రాకుండా కేవలం GPS కోఆర్డినేట్స్ తీసుకునేలా మార్చబడిన ఫంక్షన్
  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      alert("మీ బ్రౌజర్ లొకేషన్‌కు సపోర్ట్ చేయదు.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;
        
        setMapPosition({ lat: latitude, lng: longitude });
        setFormData((prev) => ({
          ...prev,
          latitude,
          longitude,
          location: `GPS Location (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`
        }));
        
        alert("లొకేషన్ విజయవంతంగా డిటెక్ట్ చేయబడింది!");
      },
      (error) => {
        console.warn("GPS Error:", error.message);
        alert("GPS కనెక్ట్ కాలేదు. దయచేసి మ్యాప్‌లో లొకేషన్‌ను ఎంచుకోండి.");
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      }
    );
  };

  const uploadImagesToCloudinary = async () => {
    const uploadedUrls = [];
    const cloudName = "qls9ufi5";
    const uploadPreset = "asf9scfw";

    for (const item of imageItems) {
      if (item.url) {
        uploadedUrls.push(item.url);
      } else if (item.file) {
        const data = new FormData();
        data.append("file", item.file);
        data.append("upload_preset", uploadPreset);

        const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
          method: "POST",
          body: data
        });

        if (!res.ok) {
          throw new Error("Cloudinary image upload failed");
        }

        const fileData = await res.json();
        uploadedUrls.push(fileData.secure_url);
      }
    }
    return uploadedUrls;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!auth.currentUser) {
      alert("దయచేసి ముందే లాగిన్ అవ్వండి!");
      navigate('/login');
      return;
    }

    if (imageItems.length === 0) {
      alert("దయచేసి కనీసం ఒక ఫోటోను అప్‌లోడ్ చేయండి!");
      return;
    }

    setLoading(true);
    try {
      const uploadedImageUrls = await uploadImagesToCloudinary();
      const mainImage = uploadedImageUrls[0] || '';

      const adPayload = {
        category: formData.category,
        title: formData.title,
        description: formData.description,
        price: String(formData.price),
        state: formData.state,
        city: formData.city,
        location: formData.location,
        imageUrl: mainImage,
        image: mainImage,
        images: uploadedImageUrls,
        latitude: formData.latitude,
        longitude: formData.longitude,
        details: formData.details,
        userPhone: auth.currentUser.phoneNumber || "+918712647918",
        updatedAt: serverTimestamp()
      };

      if (id) {
        const docRef = doc(db, "ads", id);
        await updateDoc(docRef, adPayload);
        alert("యాడ్ విజయవంతంగా అప్‌డేట్ చేయబడింది!");
        navigate(`/item/${id}`);
      } else {
        adPayload.userId = auth.currentUser.uid;
        adPayload.sellerEmail = auth.currentUser.email;
        adPayload.createdAt = serverTimestamp();
        adPayload.status = "PENDING_PAYMENT";
        adPayload.paymentStatus = "UNPAID";
        adPayload.validityDays = 30;
        adPayload.listingFee = 100;

        const docRef = await addDoc(collection(db, "ads"), adPayload);
        
        navigate(`/payment?adId=${docRef.id}`, { state: { adId: docRef.id } });
      }
    } catch (error) {
      console.error("Error submitting ad:", error);
      alert("యాడ్ సబ్మిట్ చేయడంలో లోపం వచ్చింది. దయచేసి నెట్‌వర్క్ కనెక్షన్ తనిఖీ చేయండి.");
    }
    setLoading(false);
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
    <div className="max-w-xl mx-auto p-4 bg-white min-h-screen pb-24">
      <div className="flex items-center gap-3 mb-6 border-b pb-3">
        <button 
          type="button"
          onClick={() => {
            if (step > 1 && !id) setStep(step - 1);
            else navigate(-1);
          }} 
          className="p-1 hover:bg-gray-100 rounded-full"
        >
          <ArrowLeft size={24} />
        </button>
        <h1 className="text-xl font-black text-gray-900 uppercase">
          {id ? 'Edit Ad' : step === 1 ? 'Choose Category' : step === 2 ? 'Include Some Details' : 'Ad Details & Photos'}
        </h1>
      </div>

      {step === 1 && !id && (
        <div className="space-y-3">
          <p className="text-xs font-bold text-gray-500 uppercase mb-4">Select what you are offering:</p>
          {Object.keys(CATEGORY_CONFIG).map((key) => (
            <div
              key={key}
              onClick={() => handleCategorySelect(key)}
              className="flex items-center justify-between p-4 border-b border-gray-200 hover:bg-blue-50/30 cursor-pointer transition"
            >
              <span className="font-bold text-gray-800 text-base">{CATEGORY_CONFIG[key].name}</span>
              <ChevronRight size={20} className="text-gray-400" />
            </div>
          ))}
        </div>
      )}

      {step === 2 && (
        <div className="space-y-5">
          <div className="bg-yellow-50 border-l-4 border-yellow-400 p-3 text-xs font-bold text-yellow-800 flex justify-between items-center">
            <span>Selected Category: {currentCategoryConfig.name}</span>
            {!id && (
              <button 
                type="button"
                onClick={() => setStep(1)} 
                className="text-blue-900 underline font-extrabold"
              >
                Change
              </button>
            )}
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
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              )}

              {field.type === 'button_group' && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {field.options.map((opt) => {
                    const isSelected = formData.details[field.id] === opt;
                    return (
                      <button
                        type="button"
                        key={opt}
                        onClick={() => handleDetailChange(field.id, opt)}
                        className={`px-4 py-2 rounded-lg text-xs font-bold border transition ${
                          isSelected 
                            ? 'bg-blue-900 text-white border-blue-900 shadow-md' 
                            : 'bg-white text-gray-700 border-gray-300 hover:border-gray-400'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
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
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1">
            <label className="block text-xs font-black text-gray-700 uppercase">Ad Title</label>
            <input
              type="text"
              name="title"
              value={formData.title}
              onChange={handleMainChange}
              required
              placeholder="Mention key features (e.g. brand, model, age)"
              className="w-full border-b border-gray-300 py-3 text-sm focus:outline-none focus:border-blue-900 bg-transparent rounded-none"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-black text-gray-700 uppercase">Description</label>
            <textarea
              name="description"
              rows="4"
              value={formData.description}
              onChange={handleMainChange}
              required
              placeholder="Include condition, features and reasons for selling"
              className="w-full border-b border-gray-300 py-3 text-sm focus:outline-none focus:border-blue-900 bg-transparent rounded-none resize-none"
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
              className="w-full border-b border-gray-300 py-3 text-sm focus:outline-none focus:border-blue-900 bg-transparent rounded-none"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="block text-xs font-black text-gray-700 uppercase">Location / Map Pin</label>
              <button
                type="button"
                onClick={handleDetectLocation}
                className="text-xs font-extrabold text-blue-900 flex items-center gap-1 hover:underline"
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
                  
                  setFormData(prev => ({
                    ...prev,
                    state: selectedState,
                    city: firstCity,
                    location: firstCity ? `${firstCity}, ${selectedState}` : selectedState
                  }));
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
                  setFormData(prev => ({
                    ...prev,
                    city: selectedCity,
                    location: `${selectedCity}, ${prev.state}`
                  }));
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
                  attribution='&copy; OpenStreetMap contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <LocationMarker />
              </MapContainer>
            </div>
            <p className="text-[11px] text-gray-500 pt-1">Selected Location: <span className="font-bold text-gray-800">{formData.location}</span></p>
          </div>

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
            {!id && (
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
              className={`${id ? 'w-full' : 'w-2/3'} bg-blue-900 text-white py-4 rounded-lg font-black text-base flex items-center justify-center gap-2 hover:bg-blue-950 transition`}
            >
              {loading ? (
                <>
                  <Loader2 className="animate-spin" size={20} />
                  <span>Processing...</span>
                </>
              ) : (
                id ? 'UPDATE AD' : 'POST NOW'
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default PostAd;
