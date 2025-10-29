#!/usr/bin/env node

// Simple approach to download InsightClub attachment

const { Office365MCPServer } = require('./enhanced-office365-mcp-server');
const fs = require('fs');
const path = require('path');

async function simpleDownloadInsightClub() {
    console.log('📥 Simple Download - InsightClub Project Confirmation');
    console.log('=' .repeat(55));
    
    const server = new Office365MCPServer();
    
    const emailId = "AAMkAGQ3ZDg1Y2Y0LTU5NzktNGM5Zi05NmYwLTNhZWVhYWNhNjcwMABGAAAAAAC_RHGbfG4PQ7OtRVtwX6l7BwBGtaPZqYG9TIy4UB1y4p9kAAAAAAEMAABGtaPZqYG9TIy4UB1y4p9kAAU7dM7fAAA=";
    const vendorDir = "/Users/thianseongyee/Claude/projects/simplysip/vendors/insightzclub";
    
    try {
        // Step 1: Get email with all attachment metadata
        console.log('\n📧 Step 1: Getting email with attachment details...');
        
        const emailWithAttachments = await server.getEmailWithAttachments(emailId, {
            includeAttachments: true,
            autoDownload: false
        });
        
        console.log(`✅ Email: "${emailWithAttachments.email.subject}"`);
        console.log(`📎 Found ${emailWithAttachments.attachments.length} attachments`);
        
        // Step 2: Find the project confirmation PDF
        console.log('\n🔍 Step 2: Finding project confirmation PDF...');
        
        let targetAttachment = null;
        
        emailWithAttachments.attachments.forEach((att, index) => {
            console.log(`   ${index + 1}. ${att.metadata.name} (${att.metadata.sizeFormatted})`);
            
            // Look for the project confirmation form
            if (att.metadata.name.toLowerCase().includes('project') && 
                att.metadata.name.toLowerCase().includes('confirmation') &&
                att.metadata.name.toLowerCase().includes('tiktok')) {
                
                targetAttachment = att;
                console.log(`      🎯 TARGET FOUND: This is the project confirmation form!`);
            }
        });
        
        if (!targetAttachment) {
            console.log('❌ Project confirmation PDF not found in attachments');
            return;
        }
        
        // Step 3: Download using Microsoft Graph API directly
        console.log('\n⬇️  Step 3: Downloading project confirmation form...');
        
        console.log(`📎 Attachment: ${targetAttachment.metadata.name}`);
        console.log(`📊 Size: ${targetAttachment.metadata.sizeFormatted}`);
        console.log(`🆔 Attachment ID: ${targetAttachment.metadata.id}`);
        
        // Use the Graph API directly to get attachment content
        await server.initialize();
        
        const attachment = await server.graphClient
            .api(`/users/${server.userId}/messages/${emailId}/attachments/${targetAttachment.metadata.id}`)
            .get();
        
        console.log('✅ Attachment downloaded from Office 365');
        
        // Step 4: Save to vendor directory
        console.log('\n💾 Step 4: Saving to vendor directory...');
        
        const fileName = targetAttachment.metadata.name.replace(/[^\w\s.-]/g, '_'); // Clean filename
        const filePath = path.join(vendorDir, fileName);
        
        console.log(`📁 Saving to: ${filePath}`);
        
        // Save the attachment content
        const fileBuffer = Buffer.from(attachment.contentBytes, 'base64');
        await fs.promises.writeFile(filePath, fileBuffer);
        
        // Verify file
        const stats = await fs.promises.stat(filePath);
        console.log(`✅ File saved: ${Math.round(stats.size / 1024)}KB`);
        
        // Step 5: Create context summary
        console.log('\n📝 Step 5: Creating context summary...');
        
        const contextSummary = `# InsightClub Project Confirmation - Analysis Context

**Downloaded:** ${new Date().toISOString()}
**Source:** Allen Tan (allen.t@insightzclub.com)  
**Email Subject:** Re: Sampling Conversion Test
**Email Date:** 2025-08-21

## Document Details
- **File:** ${fileName}
- **Size:** ${targetAttachment.metadata.sizeFormatted}
- **Type:** Project Confirmation Form
- **Purpose:** TikTok Campaign Project Management confirmation

## SimplySip Strategic Context (as of 2025-08-20)

### Current Status
- **Budget Allocated:** RM 13,700 testing phase
- **Orange Zone:** Enhanced proposal ready (RM 13,700 package)
- **Try&Review:** Awaiting Oscar's response by Aug 28
- **Timeline:** 4-week testing campaign planned
- **Success Criteria:** 150+ orders, >3% conversion rate

### Critical Challenge
- **Cost Structure Issue:** Production cost = selling price (RM 6.90)
- **Strategic Pivot Required:** Market validation + cost optimization parallel track
- **Budget Discipline:** Total testing must stay within strategic limits

### InsightClub Integration Assessment

#### Key Questions to Answer:
1. **Budget Allocation:** How much of RM 13,700 does this require?
2. **Timeline Compatibility:** Does this align with 4-week testing window?
3. **Scope Definition:** What specific TikTok conversion testing is included?
4. **Success Metrics:** Will this provide 150+ orders validation data?
5. **Statistical Power:** Can this complement Orange Zone for >95% confidence?
6. **Resource Requirements:** What internal team commitments needed?

#### Strategic Options:
- **Option A:** Replace Orange Zone with InsightClub (single-channel)
- **Option B:** Run parallel to Orange Zone (dual-channel validation)
- **Option C:** Delay InsightClub until cost structure resolved

#### Decision Framework:
- If budget <RM 5,000 → Consider complementary approach
- If superior statistical power → Evaluate as primary channel
- If timeline conflicts → Prioritize Orange Zone (materials ready)
- If overlapping scope → Choose based on conversion validation capability

## Action Items
- [ ] **IMMEDIATE:** Review PDF terms and scope definition
- [ ] **STRATEGIC:** Compare with Orange Zone Enhanced Proposal
- [ ] **FINANCIAL:** Evaluate budget impact on RM 13,700 allocation
- [ ] **OPERATIONAL:** Assess Izzati's time and resource requirements
- [ ] **TIMELINE:** Check compatibility with Orange Zone negotiations
- [ ] **DECISION:** Choose single-channel vs dual-channel approach
- [ ] **RESPONSE:** Reply to Allen Tan with signed form or questions

## Next Steps
1. Open and analyze PDF content using Claude Code
2. Create comparative analysis: InsightClub vs Orange Zone vs Combined
3. Update SimplySip project context with InsightClub integration decision
4. Coordinate with Izzati on project management approach
5. Respond to Allen Tan based on strategic evaluation

---

*Strategic evaluation pending: PDF content analysis required for informed decision*
*Integration with SimplySip Prime Testing Strategy in progress*
`;

        const contextPath = path.join(vendorDir, 'InsightClub_Strategic_Context.md');
        await fs.promises.writeFile(contextPath, contextSummary);
        
        console.log(`📋 Context summary: ${contextPath}`);
        
        // Show final vendor directory structure
        console.log('\n📁 InsightClub vendor directory:');
        const dirContents = await fs.promises.readdir(vendorDir);
        dirContents.forEach(file => {
            console.log(`   ✅ ${file}`);
        });
        
        console.log('\n🎯 READY FOR ANALYSIS:');
        console.log(`📄 PDF File: ${filePath}`);
        console.log(`📋 Context: ${contextPath}`);
        console.log('\n💡 Next command:');
        console.log(`   claude read "${filePath}"`);
        
        console.log('\n✅ InsightClub attachment successfully downloaded and organized!');
        
    } catch (error) {
        console.error('❌ Download process failed:', error.message);
        console.error('Stack:', error.stack);
    }
}

// Run the download
simpleDownloadInsightClub();