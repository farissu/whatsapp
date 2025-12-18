// Tab switching untuk login/register
function showTab(tabName) {
  // Hide all tab contents
  const tabContents = document.querySelectorAll('.tab-content');
  tabContents.forEach(content => {
    content.classList.remove('active');
  });

  // Remove active class from all tabs
  const tabs = document.querySelectorAll('.tab');
  tabs.forEach(tab => {
    tab.classList.remove('active');
  });

  // Show selected tab content
  const selectedContent = document.getElementById(tabName + 'Form');
  if (selectedContent) {
    selectedContent.classList.add('active');
  }

  // Add active class to clicked tab
  event.target.classList.add('active');
}

// Auto-refresh untuk status WhatsApp (akan digunakan di step 4)
function startStatusPolling() {
  setInterval(async () => {
    try {
      const res = await fetch('/whatsapp/status');
      const data = await res.json();
      // Update UI based on status
    } catch (error) {
      console.error('Failed to fetch status:', error);
    }
  }, 5000); // Check every 5 seconds
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  console.log('Faris App Initialized');
});
