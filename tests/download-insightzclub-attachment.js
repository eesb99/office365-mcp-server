#!/usr/bin/env node

// Download InsightClub attachment and save to SimplySip vendor directory

const { Office365MCPServer } = require('./enhanced-office365-mcp-server');
const fs = require('fs');
const path = require('path');

async function downloadInsightClubAttachment() {
    console.log('📥 Downloading InsightClub Project Confirmation Form');
    console.log('=' .repeat(60));
    
    const server = new Office365MCPServer();
    
    // Attachment details from previous analysis
    const emailId = "AAMkAGQ3ZDg1Y2Y0LTU5NzktNGM5Zi05NmYwLTNhZWVhYWNhNjcwMABGAAAAAAC_RHGbfG4PQ7OtRVtwX6l7BwBGtaPZqYG9TIy4UB1y4p9kAAAAAAEMAABGtaPZqYG9TIy4UB1y4p9kAAU7dM7fAAA=";
    const attachmentId = "AAMkAGQ3ZDg1Y2Y0LTU5NzktNGM5Zi05NmYwLTNhZWVhYWNhNjcwMABGAAAAAAC_RHGbfG4PQ7OtRVtwX6l7BwBGtaPZqYG9TIy4UB1y4p9kAAAAAAEMAABGtaPZqYG9TIy4UB1y4p9kAAU7dM7fAAABEgAQAK_jDAgTFntAn6pRHYUZtzQ=";
    const fileName = "InsightzClub_Project_Confirmation_form_UNO_NUTRITION_Tiktok_Campaign_Project_Management.pdf";
    const vendorDir = "/Users/thianseongyee/Claude/projects/simplysip/vendors/insightzclub";
    
    try {
        console.log('📧 Email ID:', emailId);
        console.log('📎 Attachment ID:', attachmentId);
        console.log('📁 Target Directory:', vendorDir);
        console.log('📄 File Name:', fileName);
        
        // Download the attachment using the MCP server
        console.log('\n⬇️  Downloading attachment...');
        
        const downloadResult = await server.office365.circuitBreaker.execute(async () => {
            return await server.office365.downloadAttachmentSafely(
                attachmentId, 
                emailId, 
                { maxSize: 10 * 1024 * 1024 } // 10MB limit
            );
        });
        
        if (!downloadResult.success) {
            throw new Error(`Download failed: ${downloadResult.error}`);
        }
        
        console.log('✅ Download successful!');
        console.log(`📊 File size: ${downloadResult.metadata.sizeFormatted}`);
        console.log(`📋 Content type: ${downloadResult.metadata.contentType}`);
        
        // Save to vendor directory
        const filePath = path.join(vendorDir, fileName);
        
        console.log(`\n💾 Saving to: ${filePath}`);
        
        // Convert base64 content to buffer and save
        const fileBuffer = Buffer.from(downloadResult.contentBytes, 'base64');
        await fs.promises.writeFile(filePath, fileBuffer);
        
        console.log('✅ File saved successfully!');
        
        // Verify file was saved correctly
        const stats = await fs.promises.stat(filePath);
        console.log(`📏 Saved file size: ${Math.round(stats.size / 1024)}KB`);
        
        // Create a summary file with context
        const summaryContent = `# InsightClub Project Confirmation Form

**Downloaded:** ${new Date().toISOString()}
**Source:** Allen Tan (allen.t@insightzclub.com)
**Email Subject:** Re: Sampling Conversion Test
**Email Date:** 2025-08-21

## File Details
- **File Name:** ${fileName}
- **Size:** ${downloadResult.metadata.sizeFormatted}
- **Type:** ${downloadResult.metadata.contentType}
- **Email Context:** Project confirmation form for signed confirmation from UNO Nutrition

## Email Content Preview
"Following up on Amit's email, please find attached the project confirmation form for signed confirmation from your end."

## Related SimplySip Context
- **Current Budget:** RM 13,700 testing phase allocation
- **Orange Zone Status:** Enhanced proposal ready for presentation
- **Try&Review Status:** Awaiting Oscar's response by Aug 28
- **Success Criteria:** 150+ orders, >3% conversion rate, >4.0/5.0 satisfaction

## Action Required
- [ ] Review project confirmation form terms
- [ ] Evaluate budget allocation vs SimplySip testing budget
- [ ] Check timeline compatibility with Orange Zone negotiations
- [ ] Assess strategic fit with parallel validation approach
- [ ] Sign and return if terms acceptable
- [ ] Coordinate with Izzati (mentioned in email chain)

## Next Steps
1. Open PDF and review all terms and conditions
2. Compare scope with Orange Zone Enhanced Proposal
3. Evaluate resource commitments (time, budget, personnel)
4. Make strategic decision on dual-channel vs single-channel testing
5. Respond to Allen Tan with confirmation or questions
`;

        const summaryPath = path.join(vendorDir, 'InsightClub_Project_Context.md');
        await fs.promises.writeFile(summaryPath, summaryContent);
        
        console.log(`📝 Context summary created: ${summaryPath}`);
        
        // List all files in the InsightClub vendor directory
        console.log('\n📁 InsightClub vendor directory contents:');
        const dirContents = await fs.promises.readdir(vendorDir);
        dirContents.forEach(file => {
            console.log(`   ✅ ${file}`);
        });
        
        console.log('\n🎯 NEXT ACTIONS:');
        console.log('1. Review the PDF using Claude Code:');
        console.log(`   claude read "${filePath}"`);
        console.log('');
        console.log('2. Compare with your current SimplySip strategy');
        console.log('3. Evaluate budget allocation and timeline compatibility');
        console.log('4. Make strategic decision on InsightClub integration');
        console.log('5. Respond to Allen Tan with signed form or questions');
        
        console.log('\n✅ InsightClub attachment download and setup complete!');
        
    } catch (error) {
        console.error('❌ Download failed:', error.message);
        
        // Try alternative approach - get attachment metadata to debug
        console.log('\n🔍 Attempting to get attachment metadata for debugging...');
        try {
            const metadata = await server.office365.getEmailAttachmentMetadata(emailId);
            console.log('📋 Available attachments:');
            metadata.forEach((att, index) => {
                console.log(`   ${index + 1}. ${att.name} (${att.sizeFormatted})`);
                console.log(`      ID: ${att.id}`);
                console.log(`      Can auto-process: ${att.canAutoProcess}`);
            });
        } catch (metaError) {
            console.error('❌ Could not retrieve attachment metadata:', metaError.message);
        }
    }
}

// Run the download
downloadInsightClubAttachment();