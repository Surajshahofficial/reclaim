/**
 * RECLAIM — BMSCE Lost & Found
 * Supabase Data, Auth & Storage Layer
 */
(function (global) {
  'use strict';

  const SUPABASE_URL = 'https://amonbnlbpyavdjrinfkm.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_PiPtvBEQDZpY_S-9Sgd71g_s3uN22yB';

  if (!global.supabase) {
    console.error('Supabase JS SDK failed to load.');
  }

  // Connect to our Supabase project using the public URL and publishable key
  const client = global.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  const CATEGORIES = [
    { id: 'cat_phones', name: 'Phones & Electronics' },
    { id: 'cat_bags', name: 'Bags & Backpacks' },
    { id: 'cat_ids', name: 'ID Cards & Wallets' },
    { id: 'cat_books', name: 'Books & Stationery' },
    { id: 'cat_keys', name: 'Keys' },
    { id: 'cat_clothing', name: 'Clothing & Accessories' },
    { id: 'cat_watches', name: 'Watches & Jewellery' },
    { id: 'cat_sports', name: 'Sports Equipment' },
    { id: 'cat_lab', name: 'Lab & Technical Equipment' },
    { id: 'cat_other', name: 'Other' }
  ];

  const LOCATIONS = [
    { id: 'loc_gate', name: 'Main Gate', guide: 'Bull Temple Road main entrance, next to the Security Cabin & Visitor Desk.' },
    { id: 'loc_library', name: 'Central Library', guide: 'Central Library building (Ground & 2nd Floor Reference / Reading desks).' },
    { id: 'loc_canteen', name: 'Canteen / Food Court', guide: 'Student Food Court & Vidyarthi Khaana area near the central quadrangle.' },
    { id: 'loc_auditorium', name: 'Auditorium', guide: 'B.S. Narayan Auditorium & adjacent Seminar Hall lobby.' },
    { id: 'loc_classrooms', name: 'Classrooms & Corridors', guide: 'Academic blocks (PJ Block, Mechanical Block, & CSE/ECE corridors).' },
    { id: 'loc_labs', name: 'Laboratories', guide: 'Departmental Labs & IoT / Computing Innovation Centres.' },
    { id: 'loc_sports', name: 'Sports Ground', guide: 'Outdoor Sports Ground, Basketball Court & Indoor Sports Complex.' },
    { id: 'loc_parking', name: 'Parking Area', guide: 'Student Two-Wheeler & Four-Wheeler Parking Shed.' },
    { id: 'loc_bus', name: 'Bus Bay', guide: 'College Bus Bay & BMTC stop outside the campus gate.' },
    { id: 'loc_hostel', name: 'Hostel Premises', guide: 'BMSCE Boys & Girls Hostel blocks and common rooms.' },
    { id: 'loc_admin', name: 'Admin Block', guide: 'Administrative Block — Ground Floor Lost & Found / Security Counter.' },
    { id: 'loc_other', name: 'Other / Not sure', guide: 'Check the Admin Block Lost & Found Counter for central drop-offs.' }
  ];

  function daysAgo(days) {
    const d = new Date();
    d.setDate(d.getDate() - days);
    return d.toISOString();
  }

  const FEATURED_ITEMS = [
    {
      id: 'feat_nothing_phone',
      reportType: 'lost',
      title: 'Nothing Phone (3a) White',
      categoryId: 'cat_phones',
      locationId: 'loc_canteen',
      description: 'White transparent-back Nothing Phone with glyph lights. Last seen on a table near the Canteen juice counter.',
      occurredAt: daysAgo(0),
      imageDataUrl: 'assets/items/nothing-phone.jpg',
      contactPreference: 'Through RECLAIM only',
      custodyLocation: '',
      privateDetails: '',
      adminNote: '',
      status: 'active',
      reportCode: 'RC-NP3A1',
      userId: 'campus_seed',
      reporterName: 'Suraj Sah',
      createdAt: daysAgo(0)
    },
    {
      id: 'feat_eyeglasses',
      reportType: 'found',
      title: 'Black Frame Prescription Eyeglasses',
      categoryId: 'cat_clothing',
      locationId: 'loc_auditorium',
      description: 'Black rectangular eyeglasses with silver side detailing found in the 3rd row of the Auditorium.',
      occurredAt: daysAgo(1),
      imageDataUrl: 'assets/items/eyeglasses.jpg',
      contactPreference: 'Through RECLAIM only',
      custodyLocation: 'Admin Block Lost & Found Counter',
      privateDetails: 'Silver cross emblem on temple hinge.',
      adminNote: '',
      status: 'active',
      reportCode: 'RC-EG4K2',
      userId: 'campus_seed',
      reporterName: 'Campus Admin',
      createdAt: daysAgo(1)
    },
    {
      id: 'feat_cricket_bat',
      reportType: 'found',
      title: 'SS Custom Cricket Bat (Blue Grip)',
      categoryId: 'cat_sports',
      locationId: 'loc_sports',
      description: 'English willow SS Custom cricket bat with a bright blue grip left near the main Sports Ground pavilion.',
      occurredAt: daysAgo(1),
      imageDataUrl: 'assets/items/cricket-bat.jpg',
      contactPreference: 'Through RECLAIM only',
      custodyLocation: 'Sports Department Office',
      privateDetails: 'Small black tape patch near the bottom of the handle.',
      adminNote: '',
      status: 'active',
      reportCode: 'RC-SS8B7',
      userId: 'campus_seed',
      reporterName: 'Campus Admin',
      createdAt: daysAgo(1)
    },
    {
      id: 'feat_id_card',
      reportType: 'found',
      title: 'Student ID Card on Red Lanyard',
      categoryId: 'cat_ids',
      locationId: 'loc_gate',
      description: 'Found a student ID card in a clear holder with a bright red lanyard near the Main Gate security walkway.',
      occurredAt: daysAgo(2),
      imageDataUrl: 'assets/items/id-card.jpg',
      contactPreference: 'Through RECLAIM only',
      custodyLocation: 'Main Gate Security Cabin',
      privateDetails: 'Admission number 6457 printed on front.',
      adminNote: '',
      status: 'active',
      reportCode: 'RC-ID6L9',
      userId: 'campus_seed',
      reporterName: 'Campus Admin',
      createdAt: daysAgo(2)
    },
    {
      id: 'feat_power_bank',
      reportType: 'lost',
      title: 'Mi 10000mAh Matte Grey Power Bank',
      categoryId: 'cat_phones',
      locationId: 'loc_library',
      description: 'Slim dark grey Xiaomi Mi power bank left plugged in near the Central Library reading desks.',
      occurredAt: daysAgo(2),
      imageDataUrl: 'assets/items/power-bank.jpg',
      contactPreference: 'Through RECLAIM only',
      custodyLocation: '',
      privateDetails: '',
      adminNote: '',
      status: 'active',
      reportCode: 'RC-MI5P3',
      userId: 'campus_seed',
      reporterName: 'Manish G',
      createdAt: daysAgo(2)
    },
    {
      id: 'feat_calculator',
      reportType: 'lost',
      title: 'Casio fx-991ES PLUS Scientific Calculator',
      categoryId: 'cat_lab',
      locationId: 'loc_classrooms',
      description: 'Black Casio fx-991ES PLUS (2nd edition) scientific calculator misplaced after morning lecture in PJ Block.',
      occurredAt: daysAgo(3),
      imageDataUrl: 'assets/items/calculator.jpg',
      contactPreference: 'Through RECLAIM only',
      custodyLocation: '',
      privateDetails: '',
      adminNote: '',
      status: 'active',
      reportCode: 'RC-CS9E4',
      userId: 'campus_seed',
      reporterName: 'Suraj Sah',
      createdAt: daysAgo(3)
    },
    {
      id: 'feat_backpack',
      reportType: 'found',
      title: 'Navy Blue American Tourister Backpack',
      categoryId: 'cat_bags',
      locationId: 'loc_bus',
      description: 'Navy blue American Tourister backpack with silver geometric stripes found near the Bus Bay.',
      occurredAt: daysAgo(3),
      imageDataUrl: 'assets/items/backpack.jpg',
      contactPreference: 'Through RECLAIM only',
      custodyLocation: 'Admin Block Lost & Found Counter',
      privateDetails: 'Contains a spiral notebook and USB-C cable inside front zip.',
      adminNote: '',
      status: 'active',
      reportCode: 'RC-AT2N8',
      userId: 'campus_seed',
      reporterName: 'Campus Admin',
      createdAt: daysAgo(3)
    },
    {
      id: 'feat_accessory',
      reportType: 'found',
      title: 'Campus Electronics / Gear Item',
      categoryId: 'cat_other',
      locationId: 'loc_labs',
      description: 'Found unattended near the Laboratories corridor and handed over to the campus lost property desk.',
      occurredAt: daysAgo(4),
      imageDataUrl: 'assets/items/item-8.avif',
      contactPreference: 'Through RECLAIM only',
      custodyLocation: 'Admin Block Lost & Found Counter',
      privateDetails: 'Handed in at evening lab closing.',
      adminNote: '',
      status: 'active',
      reportCode: 'RC-LB7T5',
      userId: 'campus_seed',
      reporterName: 'Campus Admin',
      createdAt: daysAgo(4)
    }
  ];

  function mapProfile(row) {
    if (!row) return null;
    return {
      id: row.id,
      fullName: row.full_name || '',
      email: row.email || '',
      role: row.role || 'user',
      memberType: row.member_type || 'Student',
      department: row.department || '',
      usn: row.usn || '',
      phone: row.phone || '',
      createdAt: row.created_at
    };
  }

  function mapItem(row) {
    if (!row) return null;
    return {
      id: row.id,
      reportType: row.report_type,
      title: row.title,
      categoryId: row.category_id,
      locationId: row.location_id,
      description: row.description,
      occurredAt: row.occurred_at,
      imageDataUrl: row.image_url || '',
      contactPreference: row.contact_preference || '',
      exactSpot: row.exact_spot || '',
      verificationQuestion: row.verification_question || '',
      custodyLocation: row.custody_location || '',
      privateDetails: row.private_details || '',
      adminNote: row.admin_note || '',
      status: row.status,
      reportCode: row.report_code,
      userId: row.user_id,
      reporterName: row.reporter_name || '',
      createdAt: row.created_at
    };
  }

  function mapClaim(row) {
    if (!row) return null;
    return {
      id: row.id,
      itemId: row.item_id,
      itemTitle: row.item_title,
      claimantId: row.claimant_id,
      claimantName: row.claimant_name,
      claimantEmail: row.claimant_email,
      ownershipDetails: row.ownership_details,
      status: row.status,
      adminFeedback: row.admin_feedback || '',
      createdAt: row.created_at,
      reviewedAt: row.reviewed_at
    };
  }

  function mapHandover(row) {
    if (!row) return null;
    return {
      id: row.id,
      claimId: row.claim_id,
      itemId: row.item_id,
      code: row.code,
      expiresAt: row.expires_at,
      createdAt: row.created_at
    };
  }

  function mapMessage(row) {
    if (!row) return null;
    return {
      id: row.id,
      conversationKey: row.conversation_key,
      itemId: row.item_id,
      senderId: row.sender_id,
      senderName: row.sender_name,
      recipientId: row.recipient_id,
      recipientName: row.recipient_name,
      body: row.body,
      isRead: row.is_read,
      createdAt: row.created_at
    };
  }

  // Generate a short unique tracking code like RC-7X4K9 for each report
  function generateReportCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    return `RC-${code}`;
  }

  // Generate a 6-digit OTP code when admin approves a claim
  function generateHandoverCode() {
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  // Build a shared chat key so two users always open the same thread for an item
  function buildConversationKey(itemId, userA, userB) {
    const pair = [userA, userB].sort();
    return `${itemId}__${pair[0]}__${pair[1]}`;
  }

  function getCategoryName(categoryId) {
    const cat = CATEGORIES.find(c => c.id === categoryId);
    return cat ? cat.name : 'Other';
  }

  function getLocationName(locationId) {
    const loc = LOCATIONS.find(l => l.id === locationId);
    return loc ? loc.name : 'Other / Not sure';
  }

  function getLocationGuide(locationId) {
    const loc = LOCATIONS.find(l => l.id === locationId);
    return loc ? loc.guide : 'Check the Admin Block Lost & Found Counter.';
  }

  // ---- Auth & Profiles ----
  // Get the currently logged-in user and their role (user or admin) from Supabase
  async function getCurrentUser() {
    try {
      const { data: { session }, error: sessErr } = await client.auth.getSession();
      if (sessErr || !session || !session.user) return null;
      const { data, error } = await client
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .maybeSingle();
      if (error || !data) {
        const email = (session.user.email || '').toLowerCase();
        const isPresetAdmin = email === 'surajsah.ci25@bmsce.ac.in' || email === 'manishg.ci25@bmsce.ac.in';
        const fallbackUser = {
          id: session.user.id,
          fullName: session.user.user_metadata?.full_name || email.split('@')[0] || 'User',
          email: session.user.email || '',
          role: isPresetAdmin ? 'admin' : 'user',
          memberType: 'Student',
          department: '',
          usn: '',
          phone: session.user.user_metadata?.phone || '',
          createdAt: session.user.created_at
        };
        await ensureProfile(fallbackUser);
        return fallbackUser;
      }
      return mapProfile(data);
    } catch {
      return null;
    }
  }

  async function signIn(email, password) {
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return await getCurrentUser();
  }

  async function signUp({ fullName, email, phone, password }) {
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName, phone: phone || '' } }
    });
    if (error) throw error;
    return data;
  }

  async function signOut() {
    await client.auth.signOut();
  }

  async function sendPasswordReset(email, redirectTo) {
    const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) throw error;
  }

  async function updatePassword(newPassword) {
    const { error } = await client.auth.updateUser({ password: newPassword });
    if (error) throw error;
  }

  async function updateProfile(userId, fields) {
    const { error } = await client
      .from('profiles')
      .update({
        full_name: fields.fullName,
        member_type: fields.memberType,
        department: fields.department,
        usn: fields.usn,
        phone: fields.phone
      })
      .eq('id', userId);
    if (error) throw error;
  }

  async function listAbuseReports() {
    let remote = [];
    try {
      const { data, error } = await client
        .from('abuse_reports')
        .select('*')
        .eq('status', 'open')
        .order('created_at', { ascending: false });
      if (!error && data) {
        remote = data.map(r => ({
          id: r.id,
          itemId: r.item_id,
          itemTitle: r.item_title,
          reportCode: r.report_code,
          reporterId: r.reporter_id,
          reporterName: r.reporter_name,
          reason: r.reason,
          status: r.status,
          createdAt: r.created_at
        }));
      }
    } catch {
      remote = [];
    }
    const local = getLocalStore().abuseReports.filter(r => r.status !== 'resolved');
    return [...local, ...remote];
  }

  async function resolveAbuseReport(id) {
    if (typeof id === 'string' && id.startsWith('lab_')) {
      const store = getLocalStore();
      const target = store.abuseReports.find(r => r.id === id);
      if (target) {
        target.status = 'resolved';
        saveLocalStore(store);
      }
      return;
    }
    const { error } = await client.from('abuse_reports').update({ status: 'resolved' }).eq('id', id);
    if (error) throw error;
  }

  async function listUsers() {
    const { data, error } = await client
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data || []).map(mapProfile);
  }

  // ---- Storage (Compress & Upload to item-photos bucket) ----
  // Resize and compress an uploaded photo to JPEG before saving
  function compressToJpegBlob(file, maxWidth) {
    const maxW = maxWidth || 900;
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error('No file selected.'));
      if (!file.type.startsWith('image/')) return reject(new Error('Please select a valid image (JPG, PNG, or WebP).'));
      if (file.size > 5 * 1024 * 1024) return reject(new Error('Image file must be 5 MB or smaller.'));

      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Failed to read the selected image.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Could not decode the selected image.'));
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > maxW) {
            h = Math.round((h * maxW) / w);
            w = maxW;
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          canvas.toBlob(blob => {
            if (!blob) reject(new Error('Image compression failed.'));
            else resolve(blob);
          }, 'image/jpeg', 0.82);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(new Error('Failed to encode image.'));
      r.readAsDataURL(blob);
    });
  }

  // Upload photo to Supabase Storage (falls back to inline JPEG if bucket/RLS is missing)
  async function uploadPhoto(file, userId, maxWidth) {
    const blob = await compressToJpegBlob(file, maxWidth || 900);
    const path = `${userId || 'anon'}/${Date.now()}_${Math.random().toString(36).slice(2, 7)}.jpg`;
    const { error } = await client.storage.from('item-photos').upload(path, blob, {
      contentType: 'image/jpeg',
      upsert: false
    });
    if (error) {
      // Fallback to compressed inline JPEG if storage bucket or RLS policy is not yet configured
      const smallBlob = await compressToJpegBlob(file, 700);
      return await blobToDataUrl(smallBlob);
    }
    const { data } = client.storage.from('item-photos').getPublicUrl(path);
    return data.publicUrl;
  }

  // ---- Items ----
  const LOCAL_ITEMS_KEY = 'reclaim_local_items_fallback';

  function getLocalItems() {
    try {
      const raw = localStorage.getItem(LOCAL_ITEMS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveLocalItems(list) {
    localStorage.setItem(LOCAL_ITEMS_KEY, JSON.stringify(list));
  }

  function isMissingTableError(err) {
    const msg = (err && err.message) || '';
    return /schema cache|does not exist|PGRST205|42P01/i.test(msg);
  }

  // Fetch items from Supabase and merge with our 8 featured campus items
  async function listItems(filter) {
    let remote = [];
    try {
      let query = client.from('items').select('*').order('created_at', { ascending: false });
      if (filter && filter.status) query = query.eq('status', filter.status);
      if (filter && filter.userId) query = query.eq('user_id', filter.userId);
      const { data, error } = await query;
      if (!error && data) remote = data.map(mapItem);
    } catch {
      remote = [];
    }

    const localExtra = getLocalItems().filter(i => {
      if (filter && filter.status && i.status !== filter.status) return false;
      if (filter && filter.userId && i.userId !== filter.userId) return false;
      return true;
    });

    if (filter && filter.userId) {
      return [...localExtra, ...remote];
    }

    const remoteCodes = new Set([...remote, ...localExtra].map(i => i.reportCode));
    const featured = FEATURED_ITEMS.filter(f => {
      if (remoteCodes.has(f.reportCode)) return false;
      if (filter && filter.status && f.status !== filter.status) return false;
      return true;
    });
    return [...localExtra, ...remote, ...featured];
  }

  async function getItemById(id) {
    const localExtraMatch = getLocalItems().find(i => i.id === id);
    if (localExtraMatch) return localExtraMatch;
    const localMatch = FEATURED_ITEMS.find(i => i.id === id);
    if (localMatch) return localMatch;
    const { data, error } = await client.from('items').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return mapItem(data);
  }

  async function ensureProfile(user) {
    if (!user || !user.id) return;
    try {
      const { data } = await client.from('profiles').select('id').eq('id', user.id).maybeSingle();
      if (!data) {
        await client.from('profiles').insert({
          id: user.id,
          full_name: user.fullName || 'User',
          email: user.email || '',
          phone: user.phone || ''
        });
      }
    } catch {
      // Ignore if already exists
    }
  }

  async function createItem(item) {
    await ensureProfile({ id: item.userId, fullName: item.reporterName, email: item.reporterEmail || '' });
    const reportCode = item.reportCode || generateReportCode();
    const { data, error } = await client
      .from('items')
      .insert({
        report_type: item.reportType,
        title: item.title,
        category_id: item.categoryId,
        location_id: item.locationId,
        description: item.description,
        occurred_at: item.occurredAt,
        image_url: item.imageDataUrl,
        contact_preference: item.contactPreference,
        exact_spot: item.exactSpot || '',
        verification_question: item.verificationQuestion || '',
        custody_location: item.custodyLocation || '',
        private_details: item.privateDetails || '',
        admin_note: item.adminNote || '',
        status: item.status || 'active',
        report_code: reportCode,
        user_id: item.userId,
        reporter_name: item.reporterName
      })
      .select()
      .single();
    if (error) throw error;
    return mapItem(data);
  }

  async function updateItem(id, fields) {
    if (typeof id === 'string' && id.startsWith('locitm_')) {
      const list = getLocalItems();
      const idx = list.findIndex(i => i.id === id);
      if (idx !== -1) {
        list[idx] = { ...list[idx], ...fields };
        saveLocalItems(list);
        return list[idx];
      }
    }

    const payload = {};
    if (fields.reportType !== undefined) payload.report_type = fields.reportType;
    if (fields.title !== undefined) payload.title = fields.title;
    if (fields.categoryId !== undefined) payload.category_id = fields.categoryId;
    if (fields.locationId !== undefined) payload.location_id = fields.locationId;
    if (fields.description !== undefined) payload.description = fields.description;
    if (fields.occurredAt !== undefined) payload.occurred_at = fields.occurredAt;
    if (fields.imageDataUrl !== undefined) payload.image_url = fields.imageDataUrl;
    if (fields.contactPreference !== undefined) payload.contact_preference = fields.contactPreference;
    if (fields.exactSpot !== undefined) payload.exact_spot = fields.exactSpot;
    if (fields.verificationQuestion !== undefined) payload.verification_question = fields.verificationQuestion;
    if (fields.custodyLocation !== undefined) payload.custody_location = fields.custodyLocation;
    if (fields.privateDetails !== undefined) payload.private_details = fields.privateDetails;
    if (fields.adminNote !== undefined) payload.admin_note = fields.adminNote;
    if (fields.status !== undefined) payload.status = fields.status;

    const { data, error } = await client.from('items').update(payload).eq('id', id).select().single();
    if (error) throw error;
    return mapItem(data);
  }

  async function syncLocalItemsToSupabase(user) {
    if (!user || !user.id) return;
    const localList = getLocalItems();
    if (localList.length === 0) return;

    const remaining = [];
    for (const item of localList) {
      try {
        await ensureProfile({ id: user.id, fullName: user.fullName, email: user.email });
        const { error } = await client.from('items').insert({
          report_type: item.reportType,
          title: item.title,
          category_id: item.categoryId,
          location_id: item.locationId,
          description: item.description,
          occurred_at: item.occurredAt || new Date().toISOString(),
          image_url: item.imageDataUrl || '',
          contact_preference: item.contactPreference || 'Through RECLAIM only',
          custody_location: item.custodyLocation || '',
          private_details: item.privateDetails || '',
          admin_note: item.adminNote || '',
          status: item.status || 'active',
          report_code: item.reportCode || generateReportCode(),
          user_id: user.id,
          reporter_name: item.reporterName || user.fullName
        });
        if (error) remaining.push(item);
      } catch {
        remaining.push(item);
      }
    }
    saveLocalItems(remaining);
  }

  async function deleteItem(id) {
    if (typeof id === 'string' && id.startsWith('locitm_')) {
      saveLocalItems(getLocalItems().filter(i => i.id !== id));
      return;
    }
    const { error } = await client.from('items').delete().eq('id', id);
    if (error) throw error;
  }

  async function listAbuseReports() {
    let remote = [];
    try {
      const { data, error } = await client
        .from('abuse_reports')
        .select('*')
        .eq('status', 'open')
        .order('created_at', { ascending: false });
      if (!error && data) {
        remote = data.map(r => ({
          id: r.id,
          itemId: r.item_id,
          itemTitle: r.item_title,
          reportCode: r.report_code,
          reporterId: r.reporter_id,
          reporterName: r.reporter_name,
          reason: r.reason,
          status: r.status,
          createdAt: r.created_at
        }));
      }
    } catch {
      remote = [];
    }
    const local = getLocalStore().abuseReports.filter(r => r.status !== 'resolved');
    return [...local, ...remote];
  }

  async function resolveAbuseReport(id) {
    if (typeof id === 'string' && id.startsWith('lab_')) {
      const store = getLocalStore();
      const target = store.abuseReports.find(r => r.id === id);
      if (target) {
        target.status = 'resolved';
        saveLocalStore(store);
      }
      return;
    }
    const { error } = await client.from('abuse_reports').update({ status: 'resolved' }).eq('id', id);
    if (error) throw error;
  }

  const LOCAL_INTERACTIONS_KEY = 'reclaim_featured_interactions';

  function getLocalStore() {
    try {
      const raw = localStorage.getItem(LOCAL_INTERACTIONS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        claims: Array.isArray(parsed.claims) ? parsed.claims : [],
        handovers: Array.isArray(parsed.handovers) ? parsed.handovers : [],
        messages: Array.isArray(parsed.messages) ? parsed.messages : [],
        abuseReports: Array.isArray(parsed.abuseReports) ? parsed.abuseReports : []
      };
    } catch {
      return { claims: [], handovers: [], messages: [], abuseReports: [] };
    }
  }

  function saveLocalStore(store) {
    localStorage.setItem(LOCAL_INTERACTIONS_KEY, JSON.stringify(store));
  }

  function isFeaturedId(id) {
    return typeof id === 'string' && id.startsWith('feat_');
  }

  // ---- Claims & Handovers ----
  async function listClaims(filter) {
    let remote = [];
    try {
      let query = client.from('claims').select('*').order('created_at', { ascending: false });
      if (filter && filter.claimantId) query = query.eq('claimant_id', filter.claimantId);
      if (filter && filter.itemId && !isFeaturedId(filter.itemId)) query = query.eq('item_id', filter.itemId);
      if (filter && Array.isArray(filter.itemIds)) {
        const validIds = filter.itemIds.filter(id => !isFeaturedId(id));
        if (validIds.length === 0) {
          query = null;
        } else {
          query = query.in('item_id', validIds);
        }
      }
      if (filter && filter.status && query) query = query.eq('status', filter.status);
      if (query) {
        const { data, error } = await query;
        if (!error && data) remote = data.map(mapClaim);
      }
    } catch {
      remote = [];
    }

    const local = getLocalStore().claims.filter(c => {
      if (filter && filter.claimantId && c.claimantId !== filter.claimantId) return false;
      if (filter && filter.itemId && c.itemId !== filter.itemId) return false;
      if (filter && Array.isArray(filter.itemIds) && !filter.itemIds.includes(c.itemId)) return false;
      if (filter && filter.status && c.status !== filter.status) return false;
      return true;
    });
    return [...local, ...remote];
  }

  async function createClaim(claim) {
    if (isFeaturedId(claim.itemId)) {
      const store = getLocalStore();
      const rec = {
        id: `lclm_${Date.now().toString(36)}`,
        itemId: claim.itemId,
        itemTitle: claim.itemTitle,
        claimantId: claim.claimantId,
        claimantName: claim.claimantName,
        claimantEmail: claim.claimantEmail,
        ownershipDetails: claim.ownershipDetails,
        status: 'pending',
        adminFeedback: '',
        createdAt: new Date().toISOString(),
        reviewedAt: null
      };
      store.claims.unshift(rec);
      saveLocalStore(store);
      return rec;
    }

    await ensureProfile({ id: claim.claimantId, fullName: claim.claimantName, email: claim.claimantEmail });
    const { data, error } = await client
      .from('claims')
      .insert({
        item_id: claim.itemId,
        item_title: claim.itemTitle,
        claimant_id: claim.claimantId,
        claimant_name: claim.claimantName,
        claimant_email: claim.claimantEmail,
        ownership_details: claim.ownershipDetails,
        status: 'pending'
      })
      .select()
      .single();
    if (error) {
      if (isMissingTableError(error)) {
        const store = getLocalStore();
        const rec = {
          id: `lclm_${Date.now().toString(36)}`,
          itemId: claim.itemId,
          itemTitle: claim.itemTitle,
          claimantId: claim.claimantId,
          claimantName: claim.claimantName,
          claimantEmail: claim.claimantEmail,
          ownershipDetails: claim.ownershipDetails,
          status: 'pending',
          adminFeedback: '',
          createdAt: new Date().toISOString(),
          reviewedAt: null
        };
        store.claims.unshift(rec);
        saveLocalStore(store);
        return rec;
      }
      throw error;
    }
    return mapClaim(data);
  }

  async function updateClaim(id, fields) {
    if (typeof id === 'string' && id.startsWith('lclm_')) {
      const store = getLocalStore();
      const target = store.claims.find(c => c.id === id);
      if (target) {
        if (fields.status !== undefined) target.status = fields.status;
        if (fields.adminFeedback !== undefined) target.adminFeedback = fields.adminFeedback;
        if (fields.reviewedAt !== undefined) target.reviewedAt = fields.reviewedAt;
        saveLocalStore(store);
      }
      return target;
    }

    const payload = {};
    if (fields.status !== undefined) payload.status = fields.status;
    if (fields.adminFeedback !== undefined) payload.admin_feedback = fields.adminFeedback;
    if (fields.reviewedAt !== undefined) payload.reviewed_at = fields.reviewedAt;
    const { data, error } = await client.from('claims').update(payload).eq('id', id).select().single();
    if (error) {
      if (isMissingTableError(error)) {
        const store = getLocalStore();
        const rec = {
          id: `lclm_${Date.now().toString(36)}`,
          itemId: claim.itemId,
          itemTitle: claim.itemTitle,
          claimantId: claim.claimantId,
          claimantName: claim.claimantName,
          claimantEmail: claim.claimantEmail,
          ownershipDetails: claim.ownershipDetails,
          status: 'pending',
          adminFeedback: '',
          createdAt: new Date().toISOString(),
          reviewedAt: null
        };
        store.claims.unshift(rec);
        saveLocalStore(store);
        return rec;
      }
      throw error;
    }
    return mapClaim(data);
  }

  async function listHandovers() {
    let remote = [];
    try {
      const { data, error } = await client.from('handovers').select('*').order('created_at', { ascending: false });
      if (!error && data) remote = data.map(mapHandover);
    } catch {
      remote = [];
    }
    const local = getLocalStore().handovers;
    return [...local, ...remote];
  }

  async function createHandover(claimId, itemId) {
    const code = generateHandoverCode();
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    if (isFeaturedId(itemId) || (typeof claimId === 'string' && claimId.startsWith('lclm_'))) {
      const store = getLocalStore();
      const rec = { id: `lhnd_${Date.now()}`, claimId, itemId, code, expiresAt, createdAt: new Date().toISOString() };
      store.handovers.unshift(rec);
      saveLocalStore(store);
      return rec;
    }
    const { data, error } = await client
      .from('handovers')
      .insert({ claim_id: claimId, item_id: itemId, code, expires_at: expiresAt })
      .select()
      .single();
    if (error) {
      if (isMissingTableError(error)) {
        const store = getLocalStore();
        const rec = { id: `lhnd_${Date.now()}`, claimId, itemId, code, expiresAt, createdAt: new Date().toISOString() };
        store.handovers.unshift(rec);
        saveLocalStore(store);
        return rec;
      }
      throw error;
    }
    return mapHandover(data);
  }

  // ---- Messages ----
  async function listMyMessages(userId) {
    let remote = [];
    try {
      const { data, error } = await client
        .from('messages')
        .select('*')
        .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
        .order('created_at', { ascending: true });
      if (!error && data) remote = data.map(mapMessage);
    } catch {
      remote = [];
    }
    const local = getLocalStore().messages.filter(m => m.senderId === userId || m.recipientId === userId);
    return [...remote, ...local].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  }

  async function getUnreadCount(userId) {
    if (!userId) return 0;
    let remoteCount = 0;
    try {
      const { count, error } = await client
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('recipient_id', userId)
        .eq('is_read', false);
      if (!error && count) remoteCount = count;
    } catch {
      remoteCount = 0;
    }
    const localCount = getLocalStore().messages.filter(m => m.recipientId === userId && !m.isRead).length;
    return remoteCount + localCount;
  }

  async function sendMessage(msg) {
    if (isFeaturedId(msg.itemId) || msg.recipientId === 'campus_seed') {
      const store = getLocalStore();
      const rec = {
        id: `lmsg_${Date.now().toString(36)}`,
        conversationKey: msg.conversationKey,
        itemId: msg.itemId,
        senderId: msg.senderId,
        senderName: msg.senderName,
        recipientId: msg.recipientId,
        recipientName: msg.recipientName,
        body: msg.body,
        isRead: false,
        createdAt: new Date().toISOString()
      };
      store.messages.push(rec);
      saveLocalStore(store);
      return rec;
    }

    await ensureProfile({ id: msg.senderId, fullName: msg.senderName });
    const { data, error } = await client
      .from('messages')
      .insert({
        conversation_key: msg.conversationKey,
        item_id: msg.itemId,
        sender_id: msg.senderId,
        sender_name: msg.senderName,
        recipient_id: msg.recipientId,
        recipient_name: msg.recipientName,
        body: msg.body,
        is_read: false
      })
      .select()
      .single();
    if (error) {
      if (isMissingTableError(error)) {
        const store = getLocalStore();
        const rec = {
          id: `lmsg_${Date.now().toString(36)}`,
          conversationKey: msg.conversationKey,
          itemId: msg.itemId,
          senderId: msg.senderId,
          senderName: msg.senderName,
          recipientId: msg.recipientId,
          recipientName: msg.recipientName,
          body: msg.body,
          isRead: false,
          createdAt: new Date().toISOString()
        };
        store.messages.push(rec);
        saveLocalStore(store);
        return rec;
      }
      throw error;
    }
    return mapMessage(data);
  }

  async function markConversationRead(convKey, userId) {
    const store = getLocalStore();
    let changed = false;
    store.messages.forEach(m => {
      if (m.conversationKey === convKey && m.recipientId === userId && !m.isRead) {
        m.isRead = true;
        changed = true;
      }
    });
    if (changed) saveLocalStore(store);

    try {
      await client
        .from('messages')
        .update({ is_read: true })
        .eq('conversation_key', convKey)
        .eq('recipient_id', userId)
        .eq('is_read', false);
    } catch {
      // Ignore if local-only conversation
    }
  }

  // ---- Abuse Reports, Notifications, Audit Logs & Settings ----
  async function createAbuseReport(rep) {
    if (isFeaturedId(rep.itemId)) {
      const store = getLocalStore();
      store.abuseReports.unshift({ ...rep, id: `lab_${Date.now()}`, createdAt: new Date().toISOString() });
      saveLocalStore(store);
      return;
    }
    await ensureProfile({ id: rep.reporterId, fullName: rep.reporterName });
    const { error } = await client.from('abuse_reports').insert({
      item_id: rep.itemId,
      item_title: rep.itemTitle,
      report_code: rep.reportCode,
      reporter_id: rep.reporterId,
      reporter_name: rep.reporterName,
      reason: rep.reason
    });
    if (error) throw error;
  }

  async function listAbuseReports() {
    let remote = [];
    try {
      const { data, error } = await client
        .from('abuse_reports')
        .select('*')
        .eq('status', 'open')
        .order('created_at', { ascending: false });
      if (!error && data) {
        remote = data.map(r => ({
          id: r.id,
          itemId: r.item_id,
          itemTitle: r.item_title,
          reportCode: r.report_code,
          reporterId: r.reporter_id,
          reporterName: r.reporter_name,
          reason: r.reason,
          status: r.status,
          createdAt: r.created_at
        }));
      }
    } catch {
      remote = [];
    }
    const local = getLocalStore().abuseReports.filter(r => r.status !== 'resolved');
    return [...local, ...remote];
  }

  async function resolveAbuseReport(id) {
    if (typeof id === 'string' && id.startsWith('lab_')) {
      const store = getLocalStore();
      const target = store.abuseReports.find(r => r.id === id);
      if (target) {
        target.status = 'resolved';
        saveLocalStore(store);
      }
      return;
    }
    const { error } = await client.from('abuse_reports').update({ status: 'resolved' }).eq('id', id);
    if (error) throw error;
  }

  async function addNotification(userId, text) {
    if (!userId || userId === 'campus_seed') return;
    try {
      await client.from('notifications').insert({ user_id: userId, text });
    } catch {
      // Non-critical notification
    }
  }

  async function listMyNotifications(userId) {
    const { data, error } = await client
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .eq('is_read', false)
      .order('created_at', { ascending: false })
      .limit(10);
    if (error) return [];
    return data || [];
  }

  async function markAllNotificationsRead(userId) {
    await client.from('notifications').update({ is_read: true }).eq('user_id', userId).eq('is_read', false);
  }

  async function addAuditLog(actorName, action, summary) {
    try {
      await client.from('audit_logs').insert({ actor_name: actorName, action, summary });
    } catch {
      // Non-critical audit log
    }
  }

  async function listAuditLogs() {
    const { data, error } = await client
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) throw error;
    return (data || []).map(r => ({
      id: r.id,
      actorName: r.actor_name,
      action: r.action,
      summary: r.summary,
      createdAt: r.created_at
    }));
  }

  async function getSettings() {
    const { data, error } = await client.from('settings').select('*').eq('id', 1).maybeSingle();
    if (error || !data) {
      return {
        heroImageUrl: '',
        contactEmail: 'lostandfound@bmsce.ac.in',
        contactPhone: '+91 80 2662 2130'
      };
    }
    return {
      heroImageUrl: data.hero_image_url || '',
      contactEmail: data.contact_email || 'lostandfound@bmsce.ac.in',
      contactPhone: data.contact_phone || '+91 80 2662 2130'
    };
  }

  async function saveSettings(s) {
    const { error } = await client
      .from('settings')
      .update({
        hero_image_url: s.heroImageUrl || '',
        contact_email: s.contactEmail,
        contact_phone: s.contactPhone
      })
      .eq('id', 1);
    if (error) throw error;
  }

  async function listAbuseReports() {
    let remote = [];
    try {
      const { data, error } = await client
        .from('abuse_reports')
        .select('*')
        .eq('status', 'open')
        .order('created_at', { ascending: false });
      if (!error && data) {
        remote = data.map(r => ({
          id: r.id,
          itemId: r.item_id,
          itemTitle: r.item_title,
          reportCode: r.report_code,
          reporterId: r.reporter_id,
          reporterName: r.reporter_name,
          reason: r.reason,
          status: r.status,
          createdAt: r.created_at
        }));
      }
    } catch {
      remote = [];
    }
    const local = getLocalStore().abuseReports.filter(r => r.status !== 'resolved');
    return [...local, ...remote];
  }

  async function resolveAbuseReport(id) {
    if (typeof id === 'string' && id.startsWith('lab_')) {
      const store = getLocalStore();
      const target = store.abuseReports.find(r => r.id === id);
      if (target) {
        target.status = 'resolved';
        saveLocalStore(store);
      }
      return;
    }
    const { error } = await client.from('abuse_reports').update({ status: 'resolved' }).eq('id', id);
    if (error) throw error;
  }

  global.ReclaimDB = {
    client,
    CATEGORIES,
    LOCATIONS,
    generateReportCode,
    generateHandoverCode,
    buildConversationKey,
    getCategoryName,
    getLocationName,
    getLocationGuide,
    getCurrentUser,
    signIn,
    signUp,
    signOut,
    sendPasswordReset,
    updatePassword,
    updateProfile,
    listUsers,
    uploadPhoto,
    listItems,
    getItemById,
    createItem,
    updateItem,
    deleteItem,
    syncLocalItemsToSupabase,
    listClaims,
    createClaim,
    updateClaim,
    listHandovers,
    createHandover,
    listMyMessages,
    getUnreadCount,
    sendMessage,
    markConversationRead,
    createAbuseReport,
    listAbuseReports,
    resolveAbuseReport,
    addNotification,
    listMyNotifications,
    markAllNotificationsRead,
    addAuditLog,
    listAuditLogs,
    getSettings,
    saveSettings
  };
})(window);
