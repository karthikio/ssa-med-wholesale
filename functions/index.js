const { onCall, onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const admin = require('firebase-admin');
const { logger } = require('firebase-functions');
const cors = require('cors')({ origin: true });

admin.initializeApp();

const stripeSecretKey = defineSecret('STRIPE_SECRET_KEY');
const stripeWebhookSecret = defineSecret('STRIPE_WEBHOOK_SECRET');

const db = admin.firestore();

// Helper function to send email via Firebase Extension
async function sendEmail(to, subject, html) {
  try {
    await db.collection('mail').add({
      to: to,
      message: {
        subject: subject,
        html: html,
      },
    });
    logger.info(`Email queued successfully to ${to}`);
    return { success: true };
  } catch (error) {
    logger.error('Error sending email:', error);
    return { success: false, error: error.message };
  }
}

// Send customer confirmation email
async function sendCustomerEmail(order, items) {
  const shortOrderId = order.id.slice(0, 8).toUpperCase();

  const itemsHtml = items.map(item => `
    <tr>
      <td style="padding: 12px; border-bottom: 1px solid #eee;">
        <strong>${item.productName}</strong>
      </td>
      <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: center;">
        ${item.quantity}
      </td>
      <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right;">
        $${item.price.toFixed(2)}
      </td>
      <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right;">
        <strong>$${(item.price * item.quantity).toFixed(2)}</strong>
      </td>
    </tr>
  `).join('');

  const emailHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #4A7C59; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
        .content { background: #f9f9f9; padding: 30px 20px; }
        .order-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
        .table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        .summary { background: #f5f5f5; padding: 15px; border-radius: 8px; margin-top: 20px; }
        .summary-row { display: flex; justify-content: space-between; padding: 8px 0; }
        .total { font-size: 1.2em; font-weight: bold; color: #4A7C59; border-top: 2px solid #4A7C59; padding-top: 10px; margin-top: 10px; }
        .footer { text-align: center; padding: 20px; color: #666; font-size: 0.9em; }
        .button { display: inline-block; background: #e3f2fd; color: #2c5f2d; padding: 12px 30px; text-decoration: none; border-radius: 6px; margin: 20px 0; font-weight: 600; }
        .status-badge { background: #4A7C59; color: white; padding: 8px 16px; border-radius: 20px; display: inline-block; margin: 10px 0; font-weight: 600; }
        .info-box { background: #e3f2fd; padding: 15px; border-radius: 8px; margin: 15px 0; border-left: 4px solid #4A7C59; }
        .shipping-address { background: #f9f9f9; padding: 15px; border-radius: 8px; margin: 15px 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1 style="margin: 0;">🌱 Order Confirmation</h1>
          <p style="margin: 10px 0 0 0; opacity: 0.9;">Thank you for your order!</p>
        </div>
        
        <div class="content">
          <h2>Hi ${order.shippingDetails.fullName},</h2>
          <p>Thank you for your order! We've received your order <strong>#${shortOrderId}</strong> and will begin processing it soon.</p>
          
          <div class="order-details">
            <div style="text-align: center; margin-bottom: 20px;">
              <span class="status-badge">✅ Order Confirmed</span>
            </div>
            
            <p><strong>Order Date:</strong> ${new Date(order.createdAt).toLocaleDateString('en-AU', {
    year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
  })}</p>
            
            <h3 style="color: #4A7C59; margin-top: 25px;">Order Items</h3>
            <table class="table">
              <thead>
                <tr style="background: #f5f5f5;">
                  <th style="padding: 12px; text-align: left;">Item</th>
                  <th style="padding: 12px; text-align: center;">Qty</th>
                  <th style="padding: 12px; text-align: right;">Price</th>
                  <th style="padding: 12px; text-align: right;">Total</th>
                </tr>
              </thead>
              <tbody>
                ${itemsHtml}
              </tbody>
            </table>
            
            <div class="summary">
              <div class="summary-row">
                <span>Subtotal:</span>
                <span>$${order.subtotal.toFixed(2)}</span>
              </div>
              <div class="summary-row">
                <span>Shipping:</span>
                <span>${order.shipping === 0 ? 'FREE' : `$${order.shipping.toFixed(2)}`}</span>
              </div>
              <div class="summary-row total">
                <span>Total:</span>
                <span>$${order.total.toFixed(2)}</span>
              </div>
            </div>
            
            <h3 style="color: #4A7C59; margin-top: 25px;">Shipping Address</h3>
            <div class="shipping-address">
              <p style="margin: 5px 0;">
                ${order.shippingDetails.fullName}<br>
                ${order.shippingDetails.address}<br>
                ${order.shippingDetails.city}, ${order.shippingDetails.state} ${order.shippingDetails.postcode}<br>
                ${order.shippingDetails.country || 'India'}<br>
                <strong>Phone:</strong> ${order.shippingDetails.phone}
              </p>
            </div>
          </div>
          
          <div class="info-box">
            <p style="margin: 0;"><strong>📌 What's Next?</strong></p>
            <p style="margin: 10px 0 0 0;">We'll send you another email once your order has been shipped with tracking information. You can also track your order status in your account.</p>
          </div>
          
          <p style="text-align: center;">
            <a href="${process.env.WEBSITE_URL || 'http://localhost:5173'}/profile" class="button">
              Track Your Order
            </a>
          </p>
          
          <p>If you have any questions about your order, please don't hesitate to contact us.</p>
        </div>
        
        <div class="footer">
          <p><strong>SRI SARATHAA AGENCIES</strong></p>
          <p>📍 Madurai, Tamil Nadu</p>
          <p>📧 ${process.env.OWNER_EMAIL || 'srisarathaaagencies28@gmail.com'} | 📞 +61 420 817 303</p>
          <p style="margin-top: 15px; color: #999; font-size: 0.85em;">
            This is an automated email. Please do not reply directly to this message.
          </p>
        </div>
      </div>
    </body>
    </html>
  `;

  return await sendEmail(order.userEmail, `Order Confirmation - #${shortOrderId}`, emailHtml);
}

// Send owner notification email
async function sendOwnerEmail(orderId, orderData, items) {
  const shortOrderId = orderId.slice(0, 8).toUpperCase();

  const itemsHtml = items.map(item => `
    <tr>
      <td style="padding: 12px; border-bottom: 1px solid #eee;">
        <strong>${item.productName}</strong>
      </td>
      <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: center;">
        ${item.quantity}
      </td>
      <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right;">
        $${item.price.toFixed(2)}
      </td>
      <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right;">
        <strong>$${(item.price * item.quantity).toFixed(2)}</strong>
      </td>
    </tr>
  `).join('');

  const emailHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 700px; margin: 0 auto; padding: 20px; }
        .header { background: #2c5f2d; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
        .alert { background: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin: 20px 0; border-radius: 4px; }
        .content { background: #f9f9f9; padding: 30px 20px; }
        .order-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; }
        .table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin: 20px 0; }
        .info-box { background: #f5f5f5; padding: 15px; border-radius: 8px; }
        .summary { background: #e8f5e9; padding: 15px; border-radius: 8px; margin-top: 20px; }
        .summary-row { display: flex; justify-content: space-between; padding: 8px 0; }
        .total { font-size: 1.3em; font-weight: bold; color: #2c5f2d; border-top: 2px solid #2c5f2d; padding-top: 10px; margin-top: 10px; }
        .button { display: inline-block; background: #e3f2fd; color: #2c5f2d; padding: 12px 30px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
        .status-badge { background: #ffc107; color: #000; padding: 6px 12px; border-radius: 20px; font-size: 0.9em; font-weight: bold; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1 style="margin: 0;">🔔 New Order Received</h1>
          <p style="margin: 10px 0 0 0; opacity: 0.9;">Action Required</p>
        </div>
        
        <div class="content">
          <div class="alert">
            <strong>⚡ New Order Alert!</strong> A customer has just placed an order. Please process it as soon as possible.
          </div>
          
          <div class="order-details">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
              <h2 style="margin: 0; color: #2c5f2d;">Order #${shortOrderId}</h2>
            </div>
            
            <p><strong>Order Date:</strong> ${new Date(orderData.createdAt).toLocaleString('en-AU', {
    year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
  })}</p>
            <p><strong>Payment Status:</strong> ✅ PAID via Stripe</p>
            <p><strong>Stripe Payment ID:</strong> <code>${orderData.stripePaymentIntentId}</code></p>
            
            <h3 style="color: #2c5f2d; margin-top: 30px;">Customer Information</h3>
            <div class="info-grid">
              <div class="info-box">
                <strong>Contact Details</strong>
                <p style="margin: 10px 0 0 0;">
                  <strong>Name:</strong> ${orderData.shippingDetails.fullName}<br>
                  <strong>Email:</strong> ${orderData.userEmail}<br>
                  <strong>Phone:</strong> ${orderData.shippingDetails.phone}
                </p>
              </div>
              <div class="info-box">
                <strong>Delivery Address</strong>
                <p style="margin: 10px 0 0 0;">
                  ${orderData.shippingDetails.address}<br>
                  ${orderData.shippingDetails.city}, ${orderData.shippingDetails.state}<br>
                  ${orderData.shippingDetails.postcode}<br>
                  ${orderData.shippingDetails.country}
                </p>
              </div>
            </div>
            
            ${orderData.shippingDetails.notes ? `
              <div style="background: #fff3cd; padding: 15px; border-radius: 8px; margin: 20px 0;">
                <strong>📝 Delivery Notes:</strong>
                <p style="margin: 10px 0 0 0;">${orderData.shippingDetails.notes}</p>
              </div>
            ` : ''}
            
            <h3 style="color: #2c5f2d; margin-top: 30px;">Order Items</h3>
            <table class="table">
              <thead>
                <tr style="background: #f5f5f5;">
                  <th style="padding: 12px; text-align: left;">Item</th>
                  <th style="padding: 12px; text-align: center;">Quantity</th>
                  <th style="padding: 12px; text-align: right;">Price</th>
                  <th style="padding: 12px; text-align: right;">Total</th>
                </tr>
              </thead>
              <tbody>
                ${itemsHtml}
              </tbody>
            </table>
            
            <div class="summary">
              <div class="summary-row">
                <span>Subtotal:</span>
                <span>$${orderData.subtotal.toFixed(2)}</span>
              </div>
              <div class="summary-row">
                <span>Shipping (${orderData.deliveryDistance.toFixed(1)}km):</span>
                <span>${orderData.shipping === 0 ? 'FREE' : `$${orderData.shipping.toFixed(2)}`}</span>
              </div>
              <div class="summary-row total">
                <span>Total Revenue:</span>
                <span>$${orderData.total.toFixed(2)}</span>
              </div>
            </div>
          </div>
          
          <p style="text-align: center;">
            <a href="${process.env.WEBSITE_URL || 'http://localhost:5173'}/admin" class="button">
              View in Admin Panel
            </a>
          </p>
          
          <div style="background: #e3f2fd; padding: 15px; border-radius: 8px; margin-top: 20px;">
            <strong>📦 Next Steps:</strong>
            <ol style="margin: 10px 0 0 20px; padding: 0;">
              <li>Check stock availability</li>
              <li>Prepare items for shipping</li>
              <li>Update order status in admin panel</li>
              <li>Send tracking information to customer</li>
            </ol>
          </div>
        </div>
      </div>
    </body>
    </html>
  `;

  return await sendEmail(process.env.OWNER_EMAIL || 'srisarathaaagencies28@gmail.com', `🔔 New Order - #${shortOrderId}`, emailHtml);
}

// Send admin alert for payment failures
async function sendAdminAlert(subject, message, orderData = null) {
  const emailHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #EF5350; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
        .content { background: #f9f9f9; padding: 30px 20px; }
        .alert-box { background: #ffebee; border-left: 4px solid #EF5350; padding: 15px; margin: 20px 0; border-radius: 4px; }
        .details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; }
        .button { display: inline-block; background: #EF5350; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1 style="margin: 0;">🚨 ${subject}</h1>
          <p style="margin: 10px 0 0 0; opacity: 0.9;">Action Required</p>
        </div>
        
        <div class="content">
          <div class="alert-box">
            <strong>⚠️ Alert:</strong> ${message}
          </div>
          
          ${orderData ? `
            <div class="details">
              <h3>Order Details:</h3>
              <p><strong>Customer:</strong> ${orderData.customerName || 'N/A'}</p>
              <p><strong>Email:</strong> ${orderData.customerEmail || 'N/A'}</p>
              <p><strong>Amount:</strong> $${orderData.amount || '0.00'}</p>
              <p><strong>Payment Intent:</strong> <code>${orderData.paymentIntentId || 'N/A'}</code></p>
              ${orderData.error ? `<p><strong>Error:</strong> ${orderData.error}</p>` : ''}
            </div>
          ` : ''}
          
          <p style="text-align: center;">
            <a href="https://dashboard.stripe.com" class="button">
              Check Stripe Dashboard
            </a>
          </p>
          
          <p>Please investigate this issue immediately and take appropriate action.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return await sendEmail(process.env.OWNER_EMAIL || 'srisarathaaagencies28@gmail.com', subject, emailHtml);
}

// Send payment failed email to customer
async function sendPaymentFailedEmail(customerEmail, customerName, amount) {
  const emailHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #EF5350; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
        .content { background: #f9f9f9; padding: 30px 20px; }
        .alert-box { background: #ffebee; border-left: 4px solid #EF5350; padding: 15px; margin: 20px 0; border-radius: 4px; }
        .button { display: inline-block; background: #4A7C59; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
        .footer { text-align: center; padding: 20px; color: #666; font-size: 0.9em; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1 style="margin: 0;">❌ Payment Failed</h1>
          <p style="margin: 10px 0 0 0; opacity: 0.9;">We couldn't process your payment</p>
        </div>
        
        <div class="content">
          <h2>Hi ${customerName},</h2>
          
          <div class="alert-box">
            <strong>⚠️ Payment Issue:</strong> We were unable to process your payment of <strong>$${amount}</strong>. Your order has not been placed.
          </div>
          
          <p>This could happen for several reasons:</p>
          <ul>
            <li>Insufficient funds in your account</li>
            <li>Card declined by your bank</li>
            <li>Incorrect card details</li>
            <li>Card expired</li>
          </ul>
          
          <p><strong>What to do next:</strong></p>
          <ol>
            <li>Check your payment method details</li>
            <li>Contact your bank if needed</li>
            <li>Try placing your order again</li>
          </ol>
          
          <p style="text-align: center;">
            <a href="${process.env.WEBSITE_URL || 'http://localhost:5173'}/products" class="button">
              Try Again
            </a>
          </p>
          
          <p>If you continue to experience issues, please contact us at:</p>
          <p>📧 ${process.env.OWNER_EMAIL || 'srisarathaaagencies28@gmail.com'}<br>📞 +61 420 817 303</p>
        </div>
        
        <div class="footer">
          <p><strong>SRI SARATHAA AGENCIES</strong></p>
          <p>📍 Madurai, Tamil Nadu</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return await sendEmail(customerEmail, '❌ Payment Failed - SRI SARATHAA AGENCIES', emailHtml);
}

// Calculate delivery cost based on distance
exports.calculateShipping = onCall(async (request) => {
  const { postcode } = request.data;

  const medicalLocations = [
    { name: 'Madurai', postcode: '625001', lat: 9.9252, lng: 78.1198 }
  ];

  try {
    const postcodeDoc = await db.collection('postcodes').doc(postcode).get();

    if (!postcodeDoc.exists) {
      throw new Error('Postcode not found');
    }

    const customerLocation = postcodeDoc.data();
    const customerLat = customerLocation.lat;
    const customerLng = customerLocation.lng;

    let minDistance = Infinity;
    let nearestmedical = null;

    medicalLocations.forEach(medical => {
      const distance = getDistanceFromLatLonInKm(
        medical.lat,
        medical.lng,
        customerLat,
        customerLng
      );

      if (distance < minDistance) {
        minDistance = distance;
        nearestmedical = medical.name;
      }
    });

    let shippingCost = 0;
    if (minDistance <= 30) {
      shippingCost = 0;
    } else if (minDistance <= 50) {
      shippingCost = 15;
    } else if (minDistance <= 100) {
      shippingCost = 25;
    } else {
      shippingCost = 40;
    }

    return {
      distance: parseFloat(minDistance.toFixed(1)),
      cost: shippingCost,
      medical: nearestmedical
    };
  } catch (error) {
    logger.error('Error calculating shipping:', error);
    throw new Error('Failed to calculate shipping cost');
  }
});

function getDistanceFromLatLonInKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const d = R * c;
  return d;
}

function deg2rad(deg) {
  return deg * (Math.PI / 180);
}

// Create Stripe checkout session - FIXED WITH CORS AND REGION
exports.createCheckoutSession = onRequest(
  {
    secrets: [stripeSecretKey],
    region: 'australia-southeast1'
  },
  async (req, res) => {
    // Handle CORS
    return cors(req, res, async () => {
      const stripe = require('stripe')(stripeSecretKey.value());

      // Only allow POST requests
      if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
      }

      // Check authentication
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const token = authHeader.split('Bearer ')[1];
      let decodedToken;

      try {
        decodedToken = await admin.auth().verifyIdToken(token);
      } catch (error) {
        logger.error('Token verification failed:', error);
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const { items, metadata, email, successUrl, cancelUrl } = req.body;

      try {
        // Parse metadata items
        const parsedItems = JSON.parse(metadata.items);

        const lineItems = items.map(item => ({
          price_data: {
            currency: 'aud',
            product_data: {
              name: item.price_data.product_data.name,
              description: item.price_data.product_data.description,
              images: item.price_data.product_data.images || [],
            },
            unit_amount: item.price_data.unit_amount,
          },
          quantity: item.quantity,
        }));

        const subtotal = parseFloat(metadata.subtotal);
        const shipping = parseFloat(metadata.shipping);
        const total = parseFloat(metadata.total);

        // Create temp order
        const tempOrderRef = db.collection('temp_orders').doc();
        await tempOrderRef.set({
          userId: decodedToken.uid,
          userEmail: email,
          items: parsedItems,
          shippingDetails: {
            fullName: metadata.fullName,
            phone: metadata.phone,
            address: metadata.address,
            city: metadata.city,
            state: metadata.state,
            postcode: metadata.postcode,
            country: metadata.country,
            notes: metadata.notes || ''
          },
          subtotal: subtotal,
          shipping: shipping,
          deliveryDistance: parseFloat(metadata.deliveryDistance),
          total: total,
          createdAt: new Date().toISOString(),
          status: 'temp'
        });

        // Create Stripe checkout session
        const session = await stripe.checkout.sessions.create({
          payment_method_types: ['card'],
          line_items: lineItems,
          mode: 'payment',
          success_url: successUrl,
          cancel_url: cancelUrl,
          customer_email: email,
          metadata: {
            userId: decodedToken.uid,
            tempOrderId: tempOrderRef.id,
          },
        });

        return res.status(200).json({
          sessionId: session.id,
          url: session.url,
          tempOrderId: tempOrderRef.id
        });
      } catch (error) {
        logger.error('Error creating checkout session:', error);
        return res.status(500).json({ error: 'Failed to create checkout session' });
      }
    });
  }
);

// Stripe webhook handler - UPDATED WITH ALL EVENT HANDLERS
exports.stripeWebhook = onRequest({ region: 'australia-southeast1', secrets: [stripeSecretKey, stripeWebhookSecret] }, async (req, res) => {
  const stripe = require('stripe')(stripeSecretKey.value());
  const sig = req.headers['stripe-signature'];

  let event;

  try {
    event = stripe.webhooks.constructEvent(
      req.rawBody,
      sig,
      stripeWebhookSecret.value()
    );
  } catch (err) {
    logger.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  logger.info(`Received webhook event: ${event.type}`);

  try {
    switch (event.type) {
      case 'checkout.session.completed':
        await handleCheckoutCompleted(event.data.object, stripe);
        break;

      case 'payment_intent.succeeded':
        await handlePaymentSucceeded(event.data.object);
        break;

      case 'payment_intent.payment_failed':
        await handlePaymentFailed(event.data.object);
        break;

      case 'checkout.session.expired':
        await handleSessionExpired(event.data.object);
        break;

      default:
        logger.info(`Unhandled event type: ${event.type}`);
    }

    res.json({ received: true });
  } catch (error) {
    logger.error(`Error processing webhook event ${event.type}:`, error);

    // Send admin alert on critical errors
    await sendAdminAlert(
      `🚨 Webhook Processing Error - ${event.type}`,
      `Failed to process webhook event: ${error.message}`,
      {
        paymentIntentId: event.data.object.payment_intent || event.data.object.id,
        error: error.message
      }
    );

    return res.status(500).send('Webhook processing failed');
  }
});

// Handle checkout.session.completed with idempotency
async function handleCheckoutCompleted(session, stripe) {
  logger.info('Processing checkout.session.completed');

  const tempOrderId = session.metadata.tempOrderId;
  const paymentIntentId = session.payment_intent;

  // IDEMPOTENCY CHECK: Check if order already exists with this payment intent
  const existingOrderQuery = await db.collection('orders')
    .where('stripePaymentIntentId', '==', paymentIntentId)
    .limit(1)
    .get();

  if (!existingOrderQuery.empty) {
    logger.warn(`Order already exists for payment intent: ${paymentIntentId}`);
    return; // Don't process again
  }

  const tempOrderRef = db.collection('temp_orders').doc(tempOrderId);
  const tempOrderDoc = await tempOrderRef.get();

  if (!tempOrderDoc.exists) {
    logger.error('Temp order not found:', tempOrderId);
    throw new Error('Temp order not found');
  }

  const tempOrderData = tempOrderDoc.data();

  // Handle new "lean" metadata format or legacy format
  let items = [];
  try {
    const rawItems = typeof tempOrderData.items === 'string'
      ? JSON.parse(tempOrderData.items)
      : tempOrderData.items;

    // Map lean items (id, n, q, p) back to full format if needed
    items = rawItems.map(item => ({
      productId: item.id || item.productId,
      productName: item.n || item.productName,
      quantity: item.q || item.quantity,
      price: item.p || item.price
    }));
  } catch (e) {
    logger.error('Error parsing items from metadata', e);
    // Fallback if parsing fails - create order with error status
  }

  // Create order with payment intent ID for idempotency
  const orderRef = db.collection('orders').doc();
  let orderData = {
    ...tempOrderData,
    items: items, // Use processed items
    id: orderRef.id,
    stripePaymentIntentId: paymentIntentId,
    stripeSessionId: session.id,
    status: 'pending',
    paymentStatus: 'paid',
    createdAt: new Date().toISOString(),
    webhookProcessedAt: new Date().toISOString()
  };

  let stockIssue = false;
  let stockIssueItems = [];

  // Use Firestore transaction for atomicity
  try {
    await db.runTransaction(async (transaction) => {
      // 1. READ PHASE: Get all product documents first
      const productDocs = [];
      for (const item of items) {
        const productRef = db.collection('products').doc(item.productId);
        const productDoc = await transaction.get(productRef);
        if (!productDoc.exists) {
          throw new Error(`Product not found: ${item.productId}`);
        }
        productDocs.push({ ref: productRef, doc: productDoc, qty: item.quantity, name: item.productName });
      }

      // 2. CHECK PHASE: Check stock availability
      for (const { doc, qty, name } of productDocs) {
        const currentStock = doc.data().stock || 0;
        if (currentStock < qty) {
          stockIssue = true;
          stockIssueItems.push(`${name} (Requested: ${qty}, Available: ${currentStock})`);
        }
      }

      // 3. WRITE PHASE: 
      if (!stockIssue) {
        // Normal flow - reduce stock
        for (const { ref, doc, qty } of productDocs) {
          const currentStock = doc.data().stock || 0;
          transaction.update(ref, { stock: currentStock - qty });
        }
        transaction.set(orderRef, orderData);
      } else {
        // Stock Issue Flow - Create order but mark as ISSUE
        // DO NOT REDUCE STOCK
        orderData.status = 'pending';
        orderData.issueType = 'out_of_stock';
        orderData.adminAlert = true;
        orderData.issueDetails = stockIssueItems.join(', ');
        transaction.set(orderRef, orderData);
      }

      // Clear user's cart
      const userRef = db.collection('users').doc(tempOrderData.userId);
      transaction.update(userRef, { cart: [] });

      // Delete temp order
      transaction.delete(tempOrderRef);
    });

    if (stockIssue) {
      logger.warn(`Order created with STOCK ISSUE: ${orderRef.id}`);
      await sendAdminAlert(
        '⚠️ Order Paid but Out of Stock',
        `Order #${orderRef.id} was paid but items were out of stock: ${stockIssueItems.join(', ')}. verification required.`,
        { ...orderData, id: orderRef.id }
      );
      // Still send confirmation to customer so they know we got the order
      await sendCustomerEmail(orderData, items);
    } else {
      logger.info(`Order created successfully: ${orderRef.id}`);
      await sendCustomerEmail(orderData, items);
      await sendOwnerEmail(orderRef.id, orderData, items);
    }

  } catch (error) {
    logger.error('Transaction failed:', error);
    // If transaction creates an error we MUST NOT THROW if we want to avoid webhook loops
    // But for critical DB errors, maybe we should let it retry? 
    // "Product not found" is permanent, so we should catch it.
    throw error;
  }
}

// Handle payment_intent.succeeded (double confirmation)
async function handlePaymentSucceeded(paymentIntent) {
  logger.info('Processing payment_intent.succeeded');

  const paymentIntentId = paymentIntent.id;

  // Check if order exists
  const orderQuery = await db.collection('orders')
    .where('stripePaymentIntentId', '==', paymentIntentId)
    .limit(1)
    .get();

  if (orderQuery.empty) {
    logger.warn(`No order found for payment intent: ${paymentIntentId}`);
    // This is fine - checkout.session.completed will handle it
    return;
  }

  // Update order to confirm payment
  const orderDoc = orderQuery.docs[0];
  await orderDoc.ref.update({
    paymentStatus: 'paid',
    paymentConfirmedAt: new Date().toISOString(),
    paymentAmount: paymentIntent.amount / 100
  });

  logger.info(`Payment confirmed for order: ${orderDoc.id}`);
}

// Handle payment_intent.payment_failed
async function handlePaymentFailed(paymentIntent) {
  logger.error('Processing payment_intent.payment_failed');

  const paymentIntentId = paymentIntent.id;
  const errorMessage = paymentIntent.last_payment_error?.message || 'Payment declined';

  // Try to find related temp order or order
  const tempOrdersQuery = await db.collection('temp_orders')
    .where('status', '==', 'temp')
    .get();

  let customerEmail = null;
  let customerName = 'Customer';
  let amount = paymentIntent.amount / 100;

  // Check if there's a related order
  const orderQuery = await db.collection('orders')
    .where('stripePaymentIntentId', '==', paymentIntentId)
    .limit(1)
    .get();

  if (!orderQuery.empty) {
    const orderDoc = orderQuery.docs[0];
    const orderData = orderDoc.data();
    customerEmail = orderData.userEmail;
    customerName = orderData.shippingDetails?.fullName || 'Customer';

    // Mark order as payment failed
    await orderDoc.ref.update({
      paymentStatus: 'failed',
      paymentFailedAt: new Date().toISOString(),
      paymentError: errorMessage
    });
  }

  // Send alert to admin
  await sendAdminAlert(
    '🚨 Payment Failed Alert',
    `A customer's payment has failed: ${errorMessage}`,
    {
      customerEmail: customerEmail || 'Unknown',
      customerName: customerName,
      amount: amount.toFixed(2),
      paymentIntentId: paymentIntentId,
      error: errorMessage
    }
  );

  // Send email to customer if we have their email
  if (customerEmail) {
    await sendPaymentFailedEmail(customerEmail, customerName, amount.toFixed(2));
  }

  logger.info(`Payment failed notification sent for: ${paymentIntentId}`);
}

// Handle checkout.session.expired
async function handleSessionExpired(session) {
  logger.info('Processing checkout.session.expired');

  const tempOrderId = session.metadata?.tempOrderId;

  if (!tempOrderId) {
    logger.warn('No temp order ID in expired session');
    return;
  }

  // Delete the temp order
  const tempOrderRef = db.collection('temp_orders').doc(tempOrderId);
  const tempOrderDoc = await tempOrderRef.get();

  if (tempOrderDoc.exists) {
    await tempOrderRef.delete();
    logger.info(`Deleted expired temp order: ${tempOrderId}`);
  }
}

// Scheduled function to cleanup old temp orders (runs daily)
exports.cleanupTempOrders = require('firebase-functions').pubsub
  .schedule('every 24 hours')
  .onRun(async (context) => {
    const cutoffTime = new Date();
    cutoffTime.setHours(cutoffTime.getHours() - 24); // 24 hours ago

    const oldTempOrders = await db.collection('temp_orders')
      .where('createdAt', '<', cutoffTime.toISOString())
      .get();

    const batch = db.batch();
    let deleteCount = 0;

    oldTempOrders.forEach((doc) => {
      batch.delete(doc.ref);
      deleteCount++;
    });

    if (deleteCount > 0) {
      await batch.commit();
      logger.info(`Deleted ${deleteCount} old temp orders`);
    }

    return null;
  });
