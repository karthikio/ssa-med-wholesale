import { useState, useEffect } from 'react';
import { collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, query, orderBy, writeBatch } from 'firebase/firestore';
import { db } from '../config/firebase';
import { uploadToFirebase, deleteFromFirebase } from '../config/firebaseStorage';
import { Plus, X, Upload, Edit2, Trash2, Image as ImageIcon, Info, ChevronUp, ChevronDown } from 'lucide-react';
import './AdminModules.css';
import './Content.css';


const Content = () => {
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    link: '',
    buttonText: '',
    imageUrl: '',
    imageKey: ''
  });

  useEffect(() => {
    const q = query(collection(db, 'banners'), orderBy('order', 'asc'));

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const bannersData = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setBanners(bannersData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 4 * 1024 * 1024) {
        alert('File size must be less than 4MB');
        return;
      }

      if (!file.type.startsWith('image/')) {
        alert('Please select an image file');
        return;
      }

      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const resetForm = () => {
    setFormData({ title: '', description: '', link: '', buttonText: '', imageUrl: '', imageKey: '' });
    setImageFile(null);
    setImagePreview('');
    setEditingId(null);
    setShowForm(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (banners.length >= 5 && !editingId) {
      alert('Maximum 5 banners allowed. Please delete one to add new.');
      return;
    }

    if (!imageFile && !formData.imageUrl) {
      alert('Please select an image');
      return;
    }

    setUploading(true);

    try {
      let imageUrl = formData.imageUrl;
      let imageKey = formData.imageKey;

      if (imageFile) {
        const uploadResult = await uploadToFirebase(imageFile, 'banners');

        if (!uploadResult.success) {
          throw new Error(uploadResult.error || 'Failed to upload image');
        }

        imageUrl = uploadResult.url;
        imageKey = uploadResult.key;

        if (editingId && formData.imageKey) {
          await deleteFromFirebase(formData.imageKey);
        }
      }

      const bannerData = {
        title: formData.title,
        description: formData.description,
        link: formData.link,
        buttonText: formData.buttonText,
        imageUrl,
        imageKey
      };

      if (editingId) {
        const bannerRef = doc(db, 'banners', editingId);
        await updateDoc(bannerRef, {
          ...bannerData,
          updatedAt: new Date().toISOString()
        });
      } else {
        const maxOrder = banners.length > 0 ? Math.max(...banners.map(b => b.order || 0)) : -1;
        await addDoc(collection(db, 'banners'), {
          ...bannerData,
          order: maxOrder + 1,
          createdAt: new Date().toISOString()
        });
      }

      resetForm();
    } catch (error) {
      console.error('Error saving banner:', error);
      alert('Failed to save banner: ' + error.message);
    } finally {
      setUploading(false);
    }
  };

  const handleEdit = (banner) => {
    setFormData({
      title: banner.title || '',
      description: banner.description || '',
      link: banner.link || '',
      buttonText: banner.buttonText || '',
      imageUrl: banner.imageUrl || '',
      imageKey: banner.imageKey || ''
    });
    setImagePreview(banner.imageUrl || '');
    setEditingId(banner.id);
    setShowForm(true);
  };

  const handleDelete = async (banner) => {
    if (window.confirm('Are you sure you want to delete this banner?')) {
      try {
        if (banner.imageKey) {
          await deleteFromFirebase(banner.imageKey);
        }
        await deleteDoc(doc(db, 'banners', banner.id));

        // Reorder remaining banners
        const batch = writeBatch(db);
        const remainingBanners = banners.filter(b => b.id !== banner.id);
        remainingBanners.forEach((b, index) => {
          const bannerRef = doc(db, 'banners', b.id);
          batch.update(bannerRef, { order: index });
        });
        await batch.commit();
      } catch (error) {
        console.error('Error deleting banner:', error);
        alert('Failed to delete banner');
      }
    }
  };

  const moveBanner = async (index, direction) => {
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= banners.length) return;

    const batch = writeBatch(db);

    const banner1Ref = doc(db, 'banners', banners[index].id);
    const banner2Ref = doc(db, 'banners', banners[newIndex].id);

    batch.update(banner1Ref, { order: newIndex });
    batch.update(banner2Ref, { order: index });

    try {
      await batch.commit();
    } catch (error) {
      console.error('Error reordering banners:', error);
      alert('Failed to reorder banners');
    }
  };

  if (loading) {
    return <div className="loading">Loading content...</div>;
  }

  return (
    <div className="admin-page-wrapper">
      <div className="admin-module">
        <div className="module-header">
          <h1>Homepage Banner Content</h1>
          <button
            className="btn-primary"
            onClick={() => setShowForm(!showForm)}
            disabled={banners.length >= 5 && !showForm}
          >
            {showForm ? <X size={18} /> : <Plus size={18} />}
            {showForm ? 'Cancel' : 'Add Banner'}
          </button>
        </div>

        <p className="info-text">
          <Info size={16} style={{ verticalAlign: 'middle', marginRight: '8px' }} />
          Maximum 5 banners allowed ({banners.length}/5)
        </p>

        {showForm && (
          <form className="form-card" onSubmit={handleSubmit}>
            <h2>{editingId ? 'Edit Banner' : 'Add New Banner'}</h2>

            <div className="form-group">
              <label>Banner Title *</label>
              <input
                type="text"
                name="title"
                value={formData.title}
                onChange={handleInputChange}
                required
                placeholder="e.g., Welcome to SRI SARATHAA AGENCIES"
              />
            </div>

            <div className="form-group">
              <label>Banner Description</label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                placeholder="Add a brief description for the banner"
                rows="3"
              />
              <small>Optional: Add descriptive text for the banner</small>
            </div>

            <div className="form-group">
              <label>Banner Link (URL)</label>
              <input
                type="url"
                name="link"
                value={formData.link}
                onChange={handleInputChange}
                placeholder="https://example.com or /products"
              />
              <small>Optional: Add a link where users will be directed when clicking the banner</small>
            </div>

            <div className="form-group">
              <label>Button Text</label>
              <input
                type="text"
                name="buttonText"
                value={formData.buttonText}
                onChange={handleInputChange}
                placeholder="e.g., Shop Now, Learn More, Explore"
              />
              <small>Optional: Custom text for the banner button (default: "Shop Now")</small>
            </div>

            <div className="form-group">
              <label>Banner Image *</label>
              <div className="file-input-wrapper">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="file-input"
                  id="banner-image"
                  required={!editingId}
                />
                <label htmlFor="banner-image" className="file-label">
                  <Upload size={18} />
                  {imageFile ? imageFile.name : 'Choose Image'}
                </label>
              </div>
              <small>Recommended: 1920x600px. Maximum: 10MB</small>
            </div>

            {imagePreview && (
              <div className="image-preview">
                <img src={imagePreview} alt="Preview" />
              </div>
            )}

            <div className="form-actions">
              <button type="submit" className="btn-primary" disabled={uploading}>
                {uploading ? (
                  <>
                    <Upload size={18} className="spinner" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <ImageIcon size={18} />
                    {editingId ? 'Update Banner' : 'Add Banner'}
                  </>
                )}
              </button>
              <button type="button" className="btn-secondary" onClick={resetForm} disabled={uploading}>
                <X size={18} />
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="banner-list">
          {banners.length === 0 ? (
            <div className="no-data">
              <Info size={48} strokeWidth={1.5} />
              <p>No banners found. Add your first banner!</p>
            </div>
          ) : (
            banners.map((banner, index) => (
              <div key={banner.id} className="banner-item">
                <div className="banner-order-controls">
                  <div className="banner-number">{index + 1}</div>
                  <div className="order-buttons">
                    <button
                      className="btn-order"
                      onClick={() => moveBanner(index, 'up')}
                      disabled={index === 0}
                      title="Move up"
                    >
                      <ChevronUp size={16} />
                    </button>
                    <button
                      className="btn-order"
                      onClick={() => moveBanner(index, 'down')}
                      disabled={index === banners.length - 1}
                      title="Move down"
                    >
                      <ChevronDown size={16} />
                    </button>
                  </div>
                </div>
                <img src={banner.imageUrl} alt={banner.title} className="banner-thumbnail" />
                <div className="banner-details">
                  <h3>{banner.title}</h3>
                  {banner.description && (
                    <p className="banner-description">{banner.description}</p>
                  )}
                  {banner.link && (
                    <p className="banner-link">
                      <strong>Link:</strong> {banner.link}
                    </p>
                  )}
                  {banner.buttonText && (
                    <p className="banner-link">
                      <strong>Button:</strong> {banner.buttonText}
                    </p>
                  )}
                </div>
                <div className="banner-actions">
                  <button className="btn-edit" onClick={() => handleEdit(banner)}>
                    <Edit2 size={16} />
                    Edit
                  </button>
                  <button className="btn-delete" onClick={() => handleDelete(banner)}>
                    <Trash2 size={16} />
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

    </div>
  );
};

export default Content;
