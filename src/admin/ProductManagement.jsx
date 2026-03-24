import { useState, useEffect } from 'react';
import { collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, query, orderBy, where, getDocs, limit, setDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import { uploadToFirebase, deleteFromFirebase } from '../config/firebaseStorage';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  Plus, X, Upload, Trash2, Search,
  Edit2, Save, Image as ImageIcon,
  Bold, Italic, List, ListOrdered,
  Heading1, Heading2, Heading3
} from 'lucide-react';
import './AdminModules.css';
import './TiptapEditor.css';
import './ProductManagement.css';


const ProductManagement = () => {
  const [products, setProducts] = useState([]);
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [imageFiles, setImageFiles] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);

  const [selectedCategory, setSelectedCategory] = useState('all');
  const [priceFilter, setPriceFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const productsPerPage = 20;

  const [formData, setFormData] = useState({
    name: '',
    scientificName: '',
    price: '',
    stock: '',
    category: '',
    description: '',
    images: [],
    varieties: []
  });

  // Variety selection states
  const [varietySearchTerm, setVarietySearchTerm] = useState('');
  const [varietySearchResults, setVarietySearchResults] = useState([]);
  const [selectedVarieties, setSelectedVarieties] = useState([]);
  const [searchingVarieties, setSearchingVarieties] = useState(false);

  const categoryLabels = {
    'pharmaceuticals-drugs': 'Pharmaceuticals and Drugs',
    'disposables': 'Disposables',
    'medical-equipment': 'Medical Equipment & Instruments',
  };

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3],
        },
      }),
    ],
    content: '',
    editorProps: {
      attributes: {
        class: 'prose prose-sm sm:prose lg:prose-lg xl:prose-2xl focus:outline-none',
      },
    },
    onUpdate: ({ editor }) => {
      setFormData(prev => ({
        ...prev,
        description: editor.getHTML()
      }));
    },
  });

  useEffect(() => {
    const q = query(collection(db, 'products'), orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const productsData = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setProducts(productsData);
      setFilteredProducts(productsData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    let filtered = [...products];

    if (selectedCategory !== 'all') {
      filtered = filtered.filter(product => product.category === selectedCategory);
    }

    if (priceFilter === 'high') {
      filtered.sort((a, b) => parseFloat(b.price) - parseFloat(a.price));
    } else if (priceFilter === 'low') {
      filtered.sort((a, b) => parseFloat(a.price) - parseFloat(b.price));
    }

    if (stockFilter === 'low') {
      filtered = filtered.filter(product => parseInt(product.stock) < 10);
    } else if (stockFilter === 'high') {
      filtered = filtered.filter(product => parseInt(product.stock) >= 50);
    }

    if (searchTerm) {
      filtered = filtered.filter(product =>
        product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (product.scientificName && product.scientificName.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    setFilteredProducts(filtered);
  }, [selectedCategory, priceFilter, stockFilter, searchTerm, products]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategory, priceFilter, stockFilter, searchTerm]);

  // Search varieties as user types
  useEffect(() => {
    const searchVarieties = async () => {
      if (varietySearchTerm.trim().length < 2) {
        setVarietySearchResults([]);
        return;
      }

      setSearchingVarieties(true);
      try {
        const searchTermLower = varietySearchTerm.toLowerCase();
        const q = query(
          collection(db, 'products'),
          orderBy('name'),
          limit(10)
        );

        const querySnapshot = await getDocs(q);
        const results = querySnapshot.docs
          .map(doc => ({
            id: doc.id,
            ...doc.data()
          }))
          .filter(product => {
            // Exclude current product being edited
            if (editingId && product.id === editingId) return false;

            // Exclude already selected varieties
            if (selectedVarieties.some(v => v.id === product.id)) return false;

            // Search by name or scientific name
            const nameMatch = product.name.toLowerCase().includes(searchTermLower);
            const scientificMatch = product.scientificName?.toLowerCase().includes(searchTermLower);

            return nameMatch || scientificMatch;
          })
          .slice(0, 5);

        setVarietySearchResults(results);
      } catch (error) {
        console.error('Error searching varieties:', error);
      } finally {
        setSearchingVarieties(false);
      }
    };

    const timeoutId = setTimeout(searchVarieties, 300);
    return () => clearTimeout(timeoutId);
  }, [varietySearchTerm, editingId, selectedVarieties]);

  const totalPages = Math.ceil(filteredProducts.length / productsPerPage);
  const indexOfLastProduct = currentPage * productsPerPage;
  const indexOfFirstProduct = indexOfLastProduct - productsPerPage;
  const currentProducts = filteredProducts.slice(indexOfFirstProduct, indexOfLastProduct);

  const handleInputChange = (e) => {
    const { name, value } = e.target;

    if (name === 'stock' && value !== '' && parseFloat(value) < 0) {
      alert('Stock cannot be a negative value');
      return;
    }

    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleImageChange = (e) => {
    const files = Array.from(e.target.files);
    const currentImageCount = imageFiles.length + (formData.images?.length || 0);

    if (currentImageCount + files.length > 4) {
      alert('Maximum 4 images allowed per product');
      return;
    }

    const validFiles = [];
    const newPreviews = [];

    for (const file of files) {
      if (file.size > 5 * 1024 * 1024) {
        alert(`${file.name} is larger than 5MB`);
        continue;
      }

      if (!file.type.startsWith('image/')) {
        alert(`${file.name} is not an image file`);
        continue;
      }

      validFiles.push(file);

      const reader = new FileReader();
      reader.onloadend = () => {
        newPreviews.push(reader.result);
        if (newPreviews.length === validFiles.length) {
          setImagePreviews(prev => [...prev, ...newPreviews]);
        }
      };
      reader.readAsDataURL(file);
    }

    setImageFiles(prev => [...prev, ...validFiles]);
  };

  const removeImage = (index, isExisting = false) => {
    if (isExisting) {
      setFormData(prev => ({
        ...prev,
        images: prev.images.filter((_, i) => i !== index)
      }));
    } else {
      const adjustedIndex = index - (formData.images?.length || 0);
      setImageFiles(prev => prev.filter((_, i) => i !== adjustedIndex));
      setImagePreviews(prev => prev.filter((_, i) => i !== adjustedIndex));
    }
  };

  const handleAddVariety = (product) => {
    if (selectedVarieties.length >= 5) {
      alert('Maximum 5 varieties allowed');
      return;
    }

    setSelectedVarieties(prev => [...prev, product]);
    setVarietySearchTerm('');
    setVarietySearchResults([]);
  };

  const handleRemoveVariety = (productId) => {
    setSelectedVarieties(prev => prev.filter(v => v.id !== productId));
  };

  const openModal = async (product = null) => {
    if (product) {
      setFormData({
        name: product.name || '',
        scientificName: product.scientificName || '',
        price: product.price || '',
        stock: product.stock || '',
        category: product.category || '',
        description: product.description || '',
        images: product.images || [],
        varieties: product.varieties || []
      });
      setEditingId(product.id);

      if (editor && product.description) {
        editor.commands.setContent(product.description);
      }

      // Fetch variety details if they exist
      if (product.varieties && product.varieties.length > 0) {
        try {
          const varietyPromises = product.varieties.map(id =>
            getDocs(query(collection(db, 'products'), where('__name__', '==', id)))
          );
          const varietySnapshots = await Promise.all(varietyPromises);
          const varietiesData = varietySnapshots
            .filter(snapshot => !snapshot.empty)
            .map(snapshot => ({
              id: snapshot.docs[0].id,
              ...snapshot.docs[0].data()
            }));
          setSelectedVarieties(varietiesData);
        } catch (error) {
          console.error('Error fetching varieties:', error);
        }
      }
    } else {
      resetForm();
    }
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setTimeout(() => {
      resetForm();
    }, 300);
  };

  const resetForm = () => {
    setFormData({
      name: '',
      scientificName: '',
      price: '',
      stock: '',
      category: '',
      description: '',
      images: [],
      varieties: []
    });
    setImageFiles([]);
    setImagePreviews([]);
    setEditingId(null);
    setSelectedVarieties([]);
    setVarietySearchTerm('');
    setVarietySearchResults([]);
    if (editor) {
      editor.commands.setContent('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (parseInt(formData.stock, 10) < 0) {
      alert('Stock cannot be a negative value');
      return;
    }

    setUploading(true);

    try {
      let images = [...(formData.images || [])];

      if (imageFiles.length > 0) {
        for (const file of imageFiles) {
          const uploadResult = await uploadToFirebase(file, 'products');

          if (!uploadResult.success) {
            throw new Error(uploadResult.error || 'Failed to upload image');
          }

          images.push({
            url: uploadResult.url,
            key: uploadResult.key
          });
        }
      }

      const productData = {
        name: formData.name,
        scientificName: formData.scientificName,
        price: parseFloat(formData.price),
        stock: parseInt(formData.stock, 10),
        category: formData.category,
        description: formData.description,
        images,
        varieties: selectedVarieties.map(v => v.id)
      };

      if (editingId) {
        const productRef = doc(db, 'products', editingId);
        await updateDoc(productRef, {
          ...productData,
          updatedAt: new Date().toISOString()
        });
      } else {
        await addDoc(collection(db, 'products'), {
          ...productData,
          createdAt: new Date().toISOString()
        });
      }

      closeModal();
    } catch (error) {
      console.error('Error saving product:', error);
      alert('Failed to save product: ' + error.message);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (product) => {
    if (window.confirm('Are you sure you want to delete this product?')) {
      try {
        if (product.images && product.images.length > 0) {
          for (const image of product.images) {
            if (image.key) {
              await deleteFromFirebase(image.key);
            }
          }
        }
        await deleteDoc(doc(db, 'products', product.id));
      } catch (error) {
        console.error('Error deleting product:', error);
        alert('Failed to delete product');
      }
    }
  };

  const clearFilters = () => {
    setSelectedCategory('all');
    setPriceFilter('all');
    setStockFilter('all');
    setSearchTerm('');
  };

  if (loading) {
    return <div className="loading">Loading products...</div>;
  }

  return (
    <div className="admin-page-wrapper">
      <div className="admin-module">
        <div className="module-header">
          <h1>Product Management</h1>
          <button
            className="btn-primary"
            onClick={() => openModal()}
          >
            <Plus size={18} />
            Add Product
          </button>
        </div>

        <div className="filters-section">
          <div className="search-box">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search products..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="filter-group">
            <label>Category</label>
            <select value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)}>
              <option value="all">All Categories</option>
              {Object.entries(categoryLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>

          <div className="filter-group">
            <label>Price</label>
            <select value={priceFilter} onChange={(e) => setPriceFilter(e.target.value)}>
              <option value="all">All Prices</option>
              <option value="high">High to Low</option>
              <option value="low">Low to High</option>
            </select>
          </div>

          <div className="filter-group">
            <label>Stock</label>
            <select value={stockFilter} onChange={(e) => setStockFilter(e.target.value)}>
              <option value="all">All Stock</option>
              <option value="low">Low (&lt;10)</option>
              <option value="high">High (≥50)</option>
            </select>
          </div>

          <button className="btn-clear-filters" onClick={clearFilters}>
            Clear
          </button>
        </div>

        <div className="results-count">
          {filteredProducts.length} of {products.length} products
        </div>

        <div className="products-grid-compact">
          {filteredProducts.length === 0 ? (
            <div className="no-data-compact">
              <p>No products found</p>
            </div>
          ) : (
            currentProducts.map(product => (
              <div key={product.id} className="product-card-compact">
                <div className="product-image-container">
                  {product.images && product.images.length > 0 ? (
                    <>
                      <img src={product.images[0].url} alt={product.name} />

                    </>
                  ) : (
                    <div className="no-image">
                      <ImageIcon size={32} strokeWidth={1.5} />
                    </div>
                  )}
                </div>

                <div className="product-details-compact">
                  <h3>{product.name}</h3>
                  {product.scientificName && (
                    <p className="scientific-name">{product.scientificName}</p>
                  )}
                  <div className="product-meta">
                    <span className="price-tag">Rs {parseFloat(product.price).toFixed(2)}</span>
                    <span className="stock-info">Stock: {product.stock}</span>
                  </div>
                  <span className="category-tag">{categoryLabels[product.category]}</span>
                </div>

                <div className="product-card-actions">
                  <button className="btn-action btn-edit-compact" onClick={() => openModal(product)}>
                    <Edit2 size={14} />
                    Edit
                  </button>
                  <button className="btn-action btn-delete-compact" onClick={() => handleDelete(product)}>
                    <Trash2 size={14} />
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {totalPages > 1 && (
          <div className="pagination-container">
            <button
              className="pagination-btn"
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
            >
              Previous
            </button>

            <div className="pagination-numbers">
              {[...Array(totalPages)].map((_, index) => {
                const page = index + 1;
                if (
                  page === 1 ||
                  page === totalPages ||
                  (page >= currentPage - 1 && page <= currentPage + 1)
                ) {
                  return (
                    <button
                      key={page}
                      className={`pagination-number ${currentPage === page ? 'active' : ''}`}
                      onClick={() => setCurrentPage(page)}
                    >
                      {page}
                    </button>
                  );
                } else if (page === currentPage - 2 || page === currentPage + 2) {
                  return <span key={page} className="pagination-ellipsis">...</span>;
                }
                return null;
              })}
            </div>

            <button
              className="pagination-btn"
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
            >
              Next
            </button>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <>
          <div className="modal-overlay" onClick={closeModal}></div>
          <div className="modal-container">
            <div className="modal-content">
              <div className="modal-header">
                <h2>{editingId ? 'Edit Product' : 'Add New Product'}</h2>
                <button className="modal-close" onClick={closeModal}>
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="modal-body">
                <div className="form-layout-split">
                  <div className="form-inputs-section">
                    <div className="form-group">
                      <label>Product Name *</label>
                      <input
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleInputChange}
                        required
                        placeholder="e.g., Paracetamol 500mg"
                      />
                    </div>

                    <div className="form-group">
                      <label>Drug Name</label>
                      <input
                        type="text"
                        name="scientificName"
                        value={formData.scientificName}
                        onChange={handleInputChange}
                        placeholder="e.g., Acetaminophen"
                      />
                    </div>

                    <div className="form-row">
                      <div className="form-group">
                        <label>Price (Rs) *</label>
                        <input
                          type="number"
                          name="price"
                          value={formData.price}
                          onChange={handleInputChange}
                          required
                          step="0.01"
                          placeholder="0.00"
                        />
                      </div>

                      <div className="form-group">
                        <label>Stock *</label>
                        <input
                          type="number"
                          name="stock"
                          value={formData.stock}
                          onChange={handleInputChange}
                          required
                          min="0"
                          placeholder="0"
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label>Category *</label>
                      <select
                        name="category"
                        value={formData.category}
                        onChange={handleInputChange}
                        required
                      >
                        <option value="">Select Category</option>
                        <option value="pharmaceuticals-drugs">Pharmaceuticals and Drugs</option>
                        <option value="disposables">Medical Disposables</option>
                        <option value="medical-equipment">Equipment & Instruments</option>
                      </select>
                    </div>
                  </div>

                  <div className="form-image-section">
                    <label>Product Images (Max 4)</label>
                    <div className="images-grid">
                      {formData.images?.map((image, index) => (
                        <div key={`existing-${index}`} className="image-preview-item">
                          <img src={image.url} alt={`Product ${index + 1}`} />
                          {index === 0 && <span className="primary-badge">Primary</span>}
                          <button
                            type="button"
                            className="btn-remove-image-small"
                            onClick={() => removeImage(index, true)}
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ))}

                      {imagePreviews.map((preview, index) => (
                        <div key={`new-${index}`} className="image-preview-item">
                          <img src={preview} alt={`New ${index + 1}`} />
                          {formData.images?.length === 0 && index === 0 && (
                            <span className="primary-badge">Primary</span>
                          )}
                          <button
                            type="button"
                            className="btn-remove-image-small"
                            onClick={() => removeImage((formData.images?.length || 0) + index, false)}
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ))}

                      {((formData.images?.length || 0) + imageFiles.length) < 4 && (
                        <label htmlFor="product-images-input" className="image-upload-box">
                          <ImageIcon size={32} strokeWidth={1.5} />
                          <span>Add Image</span>
                          <small>{4 - ((formData.images?.length || 0) + imageFiles.length)} left</small>
                        </label>
                      )}
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange}
                      className="file-input-hidden"
                      id="product-images-input"
                      multiple
                    />
                    <small className="image-info">First image will be the primary display image</small>
                  </div>
                </div>

                <div className="form-group-full">
                  <label>
                    Description
                    <span className="label-hint">Format your content with headers and lists</span>
                  </label>
                  <div className="tiptap-editor">
                    <div className="tiptap-toolbar">
                      <button
                        type="button"
                        onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
                        className={editor?.isActive('heading', { level: 1 }) ? 'is-active' : ''}
                      >
                        <Heading1 size={18} />
                      </button>
                      <button
                        type="button"
                        onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
                        className={editor?.isActive('heading', { level: 2 }) ? 'is-active' : ''}
                      >
                        <Heading2 size={18} />
                      </button>
                      <button
                        type="button"
                        onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
                        className={editor?.isActive('heading', { level: 3 }) ? 'is-active' : ''}
                      >
                        <Heading3 size={18} />
                      </button>
                      <div className="toolbar-divider" />
                      <button
                        type="button"
                        onClick={() => editor?.chain().focus().toggleBold().run()}
                        className={editor?.isActive('bold') ? 'is-active' : ''}
                      >
                        <Bold size={18} />
                      </button>
                      <button
                        type="button"
                        onClick={() => editor?.chain().focus().toggleItalic().run()}
                        className={editor?.isActive('italic') ? 'is-active' : ''}
                      >
                        <Italic size={18} />
                      </button>
                      <div className="toolbar-divider" />
                      <button
                        type="button"
                        onClick={() => editor?.chain().focus().toggleBulletList().run()}
                        className={editor?.isActive('bulletList') ? 'is-active' : ''}
                      >
                        <List size={18} />
                      </button>
                      <button
                        type="button"
                        onClick={() => editor?.chain().focus().toggleOrderedList().run()}
                        className={editor?.isActive('orderedList') ? 'is-active' : ''}
                      >
                        <ListOrdered size={18} />
                      </button>
                    </div>
                    <EditorContent editor={editor} className="tiptap-content" />
                  </div>
                </div>

                <div className="form-group-full">
                  <label>
                    Related Varieties (Optional)
                    <span className="label-hint">Add up to 5 related product varieties</span>
                  </label>

                  <div className="varieties-section">
                    <div className="variety-search-box">
                      <Search size={18} />
                      <input
                        type="text"
                        placeholder="Search products by name..."
                        value={varietySearchTerm}
                        onChange={(e) => setVarietySearchTerm(e.target.value)}
                        disabled={selectedVarieties.length >= 5}
                      />
                      {searchingVarieties && <span className="searching-indicator">Searching...</span>}
                    </div>

                    {varietySearchResults.length > 0 && (
                      <div className="variety-search-results">
                        {varietySearchResults.map(product => (
                          <div
                            key={product.id}
                            className="variety-search-item"
                            onClick={() => handleAddVariety(product)}
                          >
                            <div className="variety-search-image">
                              {product.images && product.images.length > 0 ? (
                                <img src={product.images[0].url} alt={product.name} />
                              ) : (
                                <div className="no-image-small">
                                  <ImageIcon size={20} />
                                </div>
                              )}
                            </div>
                            <div className="variety-search-info">
                              <span className="variety-search-name">{product.name}</span>
                              <span className="variety-search-price">Rs.{parseFloat(product.price).toFixed(2)}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {selectedVarieties.length > 0 && (
                      <div className="selected-varieties-list">
                        <div className="varieties-count">
                          {selectedVarieties.length}/5 varieties selected
                        </div>
                        <div className="varieties-chips">
                          {selectedVarieties.map(variety => (
                            <div key={variety.id} className="variety-chip">
                              <div className="variety-chip-image">
                                {variety.images && variety.images.length > 0 ? (
                                  <img src={variety.images[0].url} alt={variety.name} />
                                ) : (
                                  <div className="no-image-tiny">
                                    <ImageIcon size={16} />
                                  </div>
                                )}
                              </div>
                              <div className="variety-chip-info">
                                <span className="variety-chip-name">{variety.name}</span>
                                <span className="variety-chip-price">Rs.{parseFloat(variety.price).toFixed(2)}</span>
                              </div>
                              <button
                                type="button"
                                className="variety-chip-remove"
                                onClick={() => handleRemoveVariety(variety.id)}
                              >
                                <X size={16} />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {selectedVarieties.length === 0 && varietySearchTerm.length === 0 && (
                      <div className="varieties-empty-state">
                        <p>Search and select related product varieties to display on the product page</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="modal-footer">
                  <button type="button" className="btn-secondary-large" onClick={closeModal} disabled={uploading}>
                    <X size={18} />
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary-large" disabled={uploading}>
                    {uploading ? (
                      <>
                        <Upload size={18} className="spinner" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Save size={18} />
                        {editingId ? 'Update' : 'Save'}
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </>
      )}

    </div>
  );
};

export default ProductManagement;
